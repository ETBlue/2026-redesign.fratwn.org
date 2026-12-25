// docs/design/type/measure.mjs
// Checks the display type on the built site, in headless Chrome.
// Build first (`npm run build`), then:
//   node docs/design/type/measure.mjs
//   SHOTS=<folder> node docs/design/type/measure.mjs   also saves first-screen screenshots there
// It serves dist/ on SERVE_PORT (4601) and drives Chrome on CDP_PORT (9601).
// For each page below, on a first visit at 1440 px, it prints:
// - the font files downloaded, and their bytes;
// - requests that left this site (there must be none);
// - display text that Chrome drew with a font of the device and not with a
//   font file of the site (there must be none).
// For the three home pages it also prints the lower edge of the hero's
// buttons at three window sizes, and the number of lines of the slogan.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { basePrefix } from '../../../src/lib/deploy-env.mjs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DIST = fileURLToPath(new URL('../../../dist/', import.meta.url));
// The base path dist/ was built with: BASE_PATH, or the default.
const BASE = basePrefix();
const SERVE = Number(process.env.SERVE_PORT || 4601);
const CDP = Number(process.env.CDP_PORT || 9601);

const PAGES = [
  ['home-zh-tw', '/zh-tw/'], ['home-ja', '/ja/'], ['home-en', '/en/'],
  ['event', '/zh-tw/events/2019-08-31-j-cpac/'], ['event-ja', '/ja/events/2019-08-31-j-cpac/'], ['event-en', '/en/events/2019-08-31-j-cpac/'],
  ['day', '/zh-tw/conservative-values/daily-news/2024-05-10/'], ['day-ja', '/ja/conservative-values/daily-news/2024-05-10/'],
  ['domestic', '/zh-tw/domestic/'], ['international-en', '/en/international/'],
  ['values', '/zh-tw/conservative-values/'], ['values-en', '/en/conservative-values/'],
  ['members', '/zh-tw/about/roster/'], ['members-ja', '/ja/about/roster/'], ['about', '/zh-tw/about/'], ['about-en', '/en/about/'], ['about-ja', '/ja/about/'], ['publications', '/zh-tw/about/publications/'], ['members-en', '/en/about/roster/'],
];
// The display rules of src/styles/base.css.
const DISPLAY = '.block-title, .page-title, .listing-title, .event h1, .day-date, .slogan-headline, .home-mission p, ' +
  '.home-work-title, .ally-name, .ally-title, .hero-title, .card-title, .card-date-day, .cta-headline, .person-name > :not(.person-dates), .person-name:not(:has(.person-dates)), ' +
  '.home-points, .about-mission, .about-points, .tl-year-num, .tl-lead, .roster-group-title, .pub-title, .values-quote p, .event-body h2, .event-body h3, .event-body h4';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };
// dist/ under the site's base path.
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (path.includes('..')) throw new Error('bad path');
    let file;
    if (path.startsWith(`${BASE}/`)) file = join(DIST, path.slice(BASE.length));
    else throw new Error('outside the base path');
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((ok) => server.listen(SERVE, '127.0.0.1', ok));

const profile = await mkdtemp(join(tmpdir(), 'type-'));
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
const urls = new Map();
const loaded = [];
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  else if (msg.method) {
    events.push(msg.method);
    if (msg.method === 'Network.responseReceived') urls.set(msg.params.requestId, msg.params.response.url);
    if (msg.method === 'Network.loadingFinished') loaded.push([urls.get(msg.params.requestId), msg.params.encodedDataLength]);
  }
});
const send = (method, params = {}) => new Promise((ok, fail) => {
  const n = ++id;
  waiting.set(n, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});
await send('Page.enable');
await send('Network.enable');
await send('DOM.enable');
await send('CSS.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

async function open(url, width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  events.length = 0; loaded.length = 0;
  await send('Page.navigate', { url });
  for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
  await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });
  // Lazy images below the first screen never load in a capture. Load them all.
  await send('Runtime.evaluate', { awaitPromise: true, expression: `(async () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });
    await Promise.all([...document.images].map((i) => i.complete ? null
      : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 5000); })));
  })()` });
  await sleep(600);
}
async function capture(clip) {
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...clip, scale: 1 } });
  return Buffer.from(data, 'base64');
}

const url = (path) => `http://127.0.0.1:${SERVE}${BASE}${path}`;
const value = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

let bad = 0;
try {
  for (const [id, path] of PAGES) {
    await open(url(path), 1440, 900);
    await sleep(800);
    const fonts = loaded.filter(([u]) => u?.endsWith('.woff2'));
    const outside = [...new Set([...urls.values()].filter((u) => /^https?:/.test(u) && !u.startsWith(`http://127.0.0.1:${SERVE}/`)))];
    // Display text drawn with a font of the device.
    const { root } = await send('DOM.getDocument', { depth: 0 });
    const { nodeIds } = await send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: DISPLAY });
    const wrong = [];
    for (const nodeId of nodeIds) {
      const { fonts: used } = await send('CSS.getPlatformFontsForNode', { nodeId });
      const device = used.filter((f) => !f.isCustomFont);
      if (device.length) {
        const { outerHTML } = await send('DOM.getOuterHTML', { nodeId });
        wrong.push(`${device.map((f) => `${f.familyName} x${f.glyphCount}`).join(', ')}: ${outerHTML.replace(/\s+/g, ' ').slice(0, 110)}`);
      }
    }
    bad += wrong.length + outside.length;
    console.log(id, JSON.stringify({ requests: loaded.length, total: loaded.reduce((n, [, s]) => n + s, 0), fontFiles: fonts.length,
      fontBytes: fonts.reduce((n, [, s]) => n + s, 0), displayNodes: nodeIds.length, deviceFont: wrong.length, outside }));
    for (const w of wrong.slice(0, 8)) console.log('   ', w);
    if (process.env.SHOTS) await writeFile(join(process.env.SHOTS, `serif-${id}.png`), await capture({ x: 0, y: 0, width: 1440, height: 900 }));
  }
  for (const locale of ['zh-tw', 'ja', 'en']) {
    for (const [w, h] of [[1100, 800], [1280, 720], [1440, 900], [768, 1024], [390, 844], [320, 640]]) {
      await open(url(`/${locale}/`), w, h);
      console.log(locale, `${w}x${h}`, await value(`(() => { const b = [...document.querySelectorAll('.home-links a')].pop().getBoundingClientRect().bottom;
        const s = document.querySelector('.home-intro .slogan-headline');
        const parts = document.documentElement.lang === 'en' ? [s.querySelector('strong')] : [...s.children];
        const lines = new Set(parts.flatMap((e) => [...e.getClientRects()]).map((x) => Math.round(x.bottom / 4))).size;
        return JSON.stringify({ buttons: Math.round(b), sloganLines: lines, headw: Math.round(document.querySelector('.home-intro-head').getBoundingClientRect().width), sw: document.documentElement.scrollWidth }); })()`));
    }
  }
} finally {
  ws.close(); server.close();
  const exited = new Promise((ok) => chrome.once('exit', ok));
  chrome.kill();
  await Promise.race([exited, sleep(5000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
if (bad) { console.log(`${bad} problems`); process.exit(1); }
