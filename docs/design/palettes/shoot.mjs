// docs/design/palettes/shoot.mjs
// A record. The site now has one scheme (teal) and no ?palette= switch, so
// this script no longer runs against the current site.
// Screenshots of the three colour schemes, and the three comparison sheets.
// Build first (`npm run build`), then:
//   node docs/design/palettes/shoot.mjs
// It serves dist/ on SERVE_PORT (4601), drives headless Chrome on CDP_PORT
// (9601), opens each page with ?palette=<scheme>, and writes into this folder:
//   <scheme>-<view>.webp   21 files
//   compare-home.png, compare-inner.png, compare-phone.png
// The method is the one of docs/concepts/tools/shoot.mjs.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { basePrefix } from '../../../src/lib/deploy-env.mjs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = fileURLToPath(new URL('.', import.meta.url));
const DIST = fileURLToPath(new URL('../../../dist/', import.meta.url));
// The base path dist/ was built with: BASE_PATH, or the default.
const BASE = basePrefix();
const SERVE = Number(process.env.SERVE_PORT || 4601);
const CDP = Number(process.env.CDP_PORT || 9601);

const SCHEMES = [
  { id: 'teal', label: '青綠 teal' },
  { id: 'warm', label: '暖銅 warm' },
  { id: 'classic', label: '初版 classic' },
];
// view → page, width, and the part of the page to cut out (`el`), or the first screen.
const VIEWS = [
  { id: 'home', path: '/zh-tw/', width: 1440 },
  { id: 'alliance', path: '/zh-tw/', width: 1440, el: '.home-alliance' },
  { id: 'about', path: '/zh-tw/about/', width: 1440 },
  { id: 'members', path: '/zh-tw/about/roster/', width: 1440 },
  { id: 'day', path: '/zh-tw/conservative-values/daily-news/2026-08-10/', width: 1440 },
  { id: 'footer', path: '/zh-tw/', width: 1440, el: '.site-footer' },
  { id: 'home-phone', path: '/zh-tw/', width: 390, height: 844 },
];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.pdf': 'application/pdf' };
// dist/ under the site's base path, and this folder under /__palettes/ (for the sheets).
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (path.includes('..')) throw new Error('bad path');
    let file;
    if (path.startsWith('/__palettes/')) file = join(OUT, path.slice('/__palettes/'.length));
    else if (path.startsWith(`${BASE}/`)) file = join(DIST, path.slice(BASE.length));
    else throw new Error('outside the base path');
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((ok) => server.listen(SERVE, '127.0.0.1', ok));

const profile = await mkdtemp(join(tmpdir(), 'palettes-'));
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
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

async function open(url, width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  events.length = 0;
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

try {
  for (const s of SCHEMES) {
    for (const v of VIEWS) {
      const height = v.height ?? 900;
      await open(`http://127.0.0.1:${SERVE}${BASE}${v.path}?palette=${s.id}`, v.width, height);
      const got = (await send('Runtime.evaluate', { expression: 'document.documentElement.dataset.palette', returnByValue: true })).result.value;
      if (got !== s.id) throw new Error(`${v.id}: expected ${s.id}, the page has ${got}`);
      let clip = { x: 0, y: 0, width: v.width, height };
      if (v.el) {
        const r = (await send('Runtime.evaluate', { returnByValue: true, expression:
          `(() => { const r = document.querySelector(${JSON.stringify(v.el)}).getBoundingClientRect(); return { y: r.top + scrollY, h: r.height }; })()` })).result.value;
        // A little of what is above and below, so the section is seen on the page.
        const y = Math.max(0, Math.floor(r.y) - 32);
        clip = { x: 0, y, width: v.width, height: Math.ceil(r.h) + (v.el === '.site-footer' ? 32 : 64) };
      }
      const png = await capture(clip);
      await sharp(png).webp({ quality: 86 }).toFile(join(OUT, `${s.id}-${v.id}.webp`));
    }
  }

  // The comparison sheets: one HTML page each, one cell per scheme, the name above each.
  const sheet = (title, rows, colWidth, cols) => `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><style>
    body { margin: 0; padding: 40px; background: #fff; color: #1a1a1a; font: 500 30px/1.2 'PingFang TC', sans-serif; width: max-content; }
    h1 { margin: 0 0 28px; font-size: 22px; font-weight: 400; color: #666; letter-spacing: .04em; }
    .cols { display: grid; grid-template-columns: repeat(${cols}, ${colWidth}px); gap: 24px 40px; }
    h2 { margin: 0 0 14px; font-size: 30px; font-weight: 500; }
    img { display: block; width: ${colWidth}px; height: auto; margin-bottom: 24px; outline: 1px solid #d0d0d0; }
  </style><h1>${title}</h1><div class="cols">${SCHEMES.map((s) => `<div><h2>${s.label}</h2>${
    rows.map((r) => `<img src="/__palettes/${s.id}-${r}.webp">`).join('')}</div>`).join('')}</div></html>`;
  const SHEETS = [
    ['compare-home', '福和會網站配色方案：首頁', ['home', 'alliance', 'footer'], 720, 3],
    ['compare-inner', '福和會網站配色方案：關於本會、福和會成員、十分鐘知天下', ['about', 'members', 'day'], 720, 3],
    ['compare-phone', '福和會網站配色方案：手機首頁', ['home-phone'], 390, 3],
  ];
  for (const [name, title, rows, col, cols] of SHEETS) {
    await writeFile(join(OUT, `${name}.html`), sheet(title, rows, col, cols));
    await open(`http://127.0.0.1:${SERVE}/__palettes/${name}.html`, 1200, 900);
    const m = await send('Page.getLayoutMetrics');
    const png = await capture({ x: 0, y: 0, width: Math.ceil(m.cssContentSize.width), height: Math.ceil(m.cssContentSize.height) });
    await sharp(png).png({ compressionLevel: 9, palette: false }).toFile(join(OUT, `${name}.png`));
    await rm(join(OUT, `${name}.html`));
  }
} finally {
  ws.close(); server.close();
  const exited = new Promise((ok) => chrome.once('exit', ok));
  chrome.kill();
  await Promise.race([exited, sleep(5000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(`${SCHEMES.length * VIEWS.length} screenshots and 3 sheets in ${OUT}`);
