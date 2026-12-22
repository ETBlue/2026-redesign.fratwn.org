// docs/concepts/tools/shoot.mjs
// Screenshots of every page of one concept, through headless Chrome.
//   node docs/concepts/tools/shoot.mjs <concept>
// Writes into docs/concepts/<concept>/shots/:
//   <page>-1440.png, <page>-390.png  full page, prefers-reduced-motion: reduce
//   <page>-1440-fold.png             first screen (1440 × 900), normal motion, after 2.5 s
import { spawn } from 'node:child_process';
import { mkdir, readdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const concept = process.argv[2];
if (!concept) { console.error('usage: node docs/concepts/tools/shoot.mjs <concept>'); process.exit(2); }
const dir = fileURLToPath(new URL(`../${concept}/`, import.meta.url));
const out = join(dir, 'shots');
await mkdir(out, { recursive: true });
const pages = (await readdir(dir)).filter((f) => f.endsWith('.html'));

// SERVE_PORT and CDP_PORT let several shoots run at the same time.
const SERVE = Number(process.env.SERVE_PORT || 4410);
const CDP = Number(process.env.CDP_PORT || 9333);
const server = await startServer(SERVE);
const profile = await mkdtemp(join(tmpdir(), 'shoot-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`,
  `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch { /* Chrome not up yet */ }
}
if (!wsUrl) { chrome.kill(); server.close(); throw new Error('Chrome did not start'); }

const ws = new WebSocket(wsUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let id = 0;
const waiting = new Map();
const events = [];
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  else if (msg.method) events.push(msg.method);
});
const send = (method, params = {}) => new Promise((ok, fail) => {
  const n = ++id;
  waiting.set(n, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});
await send('Page.enable');

async function shot(page, width, { full, reduce }) {
  await send('Emulation.setDeviceMetricsOverride',
    { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Emulation.setEmulatedMedia',
    { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
  events.length = 0;
  await send('Page.navigate', { url: `http://127.0.0.1:${SERVE}/${concept}/${page}` });
  for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
  await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });
  if (full) {
    // A full-page capture does not scroll, so lazy images below the first
    // screen would never load. Load them all, as a reader scrolling would.
    await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });
        await Promise.all([...document.images].map((i) => i.complete ? null
          : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 5000); })));
      })()`,
    });
  }
  await sleep(full ? 800 : 2500);
  let height = 900;
  if (full) {
    const m = await send('Page.getLayoutMetrics');
    height = Math.min(Math.ceil(m.cssContentSize.height), 16000);
  }
  const { data } = await send('Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: full, clip: { x: 0, y: 0, width, height, scale: 1 } });
  return Buffer.from(data, 'base64');
}

try {
  for (const page of pages) {
    const name = page.replace(/\.html$/, '');
    await writeFile(join(out, `${name}-1440.png`), await shot(page, 1440, { full: true, reduce: true }));
    await writeFile(join(out, `${name}-390.png`), await shot(page, 390, { full: true, reduce: true }));
    await writeFile(join(out, `${name}-1440-fold.png`), await shot(page, 1440, { full: false, reduce: false }));
  }
} finally {
  ws.close(); server.close();
  // Wait for Chrome to exit before deleting its profile. Chrome keeps writing
  // to the profile while it shuts down, and rm then fails with ENOTEMPTY.
  const exited = new Promise((ok) => chrome.once('exit', ok));
  chrome.kill();
  await Promise.race([exited, sleep(5000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(`${pages.length} pages, ${pages.length * 3} screenshots in ${out}`);
