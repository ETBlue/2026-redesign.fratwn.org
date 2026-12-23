// docs/design/type/shoot.mjs
// TEMPORARY, with the serif type trial (src/lib/type.ts).
// The comparison sheets of the current type and the serif type.
// Build first (`npm run build`), then:
//   node docs/design/type/shoot.mjs            the three sheets
//   KEEP=<folder> node docs/design/type/shoot.mjs   the same, and each single screenshot in <folder>
//   KEEP=<folder> EXTRA=/zh-tw/values/,/en/values/ node docs/design/type/shoot.mjs   also these pages, in <folder> only
//   node docs/design/type/shoot.mjs measure    numbers only: the home hero's fit, and what a first visit downloads
// It serves dist/ on SERVE_PORT (4601), drives headless Chrome on CDP_PORT
// (9601), opens each page with ?type=sans and ?type=serif (scheme teal), and
// writes compare-home.png, compare-inner.png and compare-lang.png here.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = fileURLToPath(new URL('.', import.meta.url));
const DIST = fileURLToPath(new URL('../../../dist/', import.meta.url));
const BASE = '/2026-redesign.fratwn.org';
const SERVE = Number(process.env.SERVE_PORT || 4601);
const CDP = Number(process.env.CDP_PORT || 9601);

const KINDS = [
  { id: 'sans', label: '目前字體' },
  { id: 'serif', label: '襯線字體' },
];
// sheet → title, and its views: page, width, height of the cut from the top of the page.
const SHEETS = [
  ['compare-home', '福和會網站字體對照：首頁', [{ id: 'home', path: '/zh-tw/', height: 1560 }]],
  ['compare-inner', '福和會網站字體對照：活動頁、福和會成員', [
    { id: 'event', path: '/zh-tw/events/2019-08-31-j-cpac/', height: 900 },
    { id: 'members', path: '/zh-tw/about/roster/', height: 900 }]],
  ['compare-lang', '福和會網站字體對照：英文、日文首頁', [
    { id: 'home-en', path: '/en/', height: 900 },
    { id: 'home-ja', path: '/ja/', height: 900 }]],
];
const WIDTH = 1440;

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };
// dist/ under the site's base path, and this folder under /__type/ (for the sheets).
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (path.includes('..')) throw new Error('bad path');
    let file;
    if (path.startsWith('/__type/')) file = join(OUT, path.slice('/__type/'.length));
    else if (path.startsWith(`${BASE}/`)) file = join(DIST, path.slice(BASE.length));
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

const page = (path, kind) => `http://127.0.0.1:${SERVE}${BASE}${path}?palette=teal&type=${kind}`;
const value = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

try {
  if (process.argv[2] === 'measure') {
    // 1. The home hero with the serif: the lower edge of the buttons, the lines of the slogan, sideways scroll.
    for (const locale of ['zh-tw', 'ja', 'en']) {
      for (const [w, h] of [[1100, 800], [1280, 720], [1440, 900], [768, 1024], [390, 844], [320, 640]]) {
        await open(page(`/${locale}/`, 'serif'), w, h);
        console.log(locale, `${w}x${h}`, await value(`(() => { const b = [...document.querySelectorAll('.home-links a')].pop().getBoundingClientRect().bottom;
          const s = document.querySelector('.home-intro .slogan-headline');
          const parts = document.documentElement.lang === 'en' ? [s.querySelector('strong')] : [...s.children]; const lines = new Set(parts.flatMap((e) => [...e.getClientRects()]).map((x) => Math.round(x.bottom / 4))).size;
          return JSON.stringify({ buttons: Math.round(b), sloganLines: lines, headw: Math.round(document.querySelector('.home-intro-head').getBoundingClientRect().width), sw: document.documentElement.scrollWidth, type: document.documentElement.dataset.type }); })()`));
      }
    }
    // 2. What a first visit to a home page downloads, with each type. Sizes as sent by this
    //    server (not compressed); the stylesheets are also given as gzip.
    for (const locale of ['zh-tw', 'ja', 'en']) {
      for (const k of KINDS) {
        await open(page(`/${locale}/`, k.id), 1440, 900);
        await sleep(1500);
        const sum = (list) => list.reduce((n, [, size]) => n + size, 0);
        const fonts = loaded.filter(([u]) => u?.endsWith('.woff2'));
        const css = loaded.filter(([u]) => u?.includes('/fonts/') && u.endsWith('.css'));
        let gz = 0;
        for (const [u] of css) gz += gzipSync(await readFile(join(DIST, new URL(u).pathname.slice(BASE.length)))).length;
        console.log(locale, k.id, JSON.stringify({ requests: loaded.length, total: sum(loaded), fontFiles: fonts.length, fontBytes: sum(fonts), fontCss: sum(css), fontCssGzip: gz }));
      }
    }
  } else {
    // KEEP=<folder> EXTRA=<path>,<path>: more pages, as single screenshots only.
    const extra = (process.env.KEEP && process.env.EXTRA ? process.env.EXTRA.split(',') : [])
      .map((path, i) => ({ id: `extra-${i + 1}`, path, height: 1500, extra: true }));
    for (const views of [...SHEETS.map((s) => s[2]), extra]) {
      for (const v of views) {
        for (const k of KINDS) {
          await open(page(v.path, k.id), WIDTH, 900);
          const got = await value('document.documentElement.dataset.type');
          if (got !== k.id) throw new Error(`${v.id}: expected ${k.id}, the page has ${got}`);
          const png = await capture({ x: 0, y: 0, width: WIDTH, height: v.height });
          if (!v.extra) await writeFile(join(OUT, `.${k.id}-${v.id}.png`), png);
          // KEEP=<folder>: also keep each single screenshot there, at full size.
          if (process.env.KEEP) await writeFile(join(process.env.KEEP, `type-${k.id}-${v.id}.png`), png);
        }
      }
    }
    // One HTML page for each sheet: the current type on the left, the serif on the right.
    const COL = 1080;
    for (const [name, title, views] of SHEETS) {
      await writeFile(join(OUT, `.${name}.html`), `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><style>
        body { margin: 0; padding: 40px; background: #fff; color: #1a1a1a; font: 500 30px/1.2 'PingFang TC', sans-serif; width: max-content; }
        h1 { margin: 0 0 28px; font-size: 22px; font-weight: 400; color: #666; letter-spacing: .04em; }
        .cols { display: grid; grid-template-columns: repeat(2, ${COL}px); gap: 24px 40px; }
        h2 { margin: 0 0 14px; font-size: 30px; font-weight: 500; }
        img { display: block; width: ${COL}px; height: auto; margin-bottom: 24px; outline: 1px solid #d0d0d0; }
        </style><h1>${title}</h1><div class="cols">${KINDS.map((k) => `<div><h2>${k.label}</h2>${
          views.map((v) => `<img src="/__type/.${k.id}-${v.id}.png">`).join('')}</div>`).join('')}</div></html>`);
      await open(`http://127.0.0.1:${SERVE}/__type/.${name}.html`, 1200, 900);
      const m = await send('Page.getLayoutMetrics');
      const png = await capture({ x: 0, y: 0, width: Math.ceil(m.cssContentSize.width), height: Math.ceil(m.cssContentSize.height) });
      await sharp(png).png({ compressionLevel: 9, palette: false }).toFile(join(OUT, `${name}.png`));
      await rm(join(OUT, `.${name}.html`));
    }
    for (const [, , views] of SHEETS) for (const v of views) for (const k of KINDS) await rm(join(OUT, `.${k.id}-${v.id}.png`));
  }
} finally {
  ws.close(); server.close();
  const exited = new Promise((ok) => chrome.once('exit', ok));
  chrome.kill();
  await Promise.race([exited, sleep(5000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
if (process.argv[2] !== 'measure') console.log(`3 sheets in ${OUT}`);
