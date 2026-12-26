// scripts/check-controls.mjs
// Checks, in headless Chrome, that the controls of the built site can be
// used. Build first (`npm run build`), then:
//   node scripts/check-controls.mjs          prints one JSON line; exit 1 on a fault
// It serves dist/ on SERVE_PORT (4606) and drives Chrome on CDP_PORT (9606).
//
// 1. At 1440 px, every control that opens the rest of a group (保守觀點)
//    is the top thing at its own centre, and a mouse click there opens the
//    group.
// 2. On a phone (390 px), on the pages with a row of years, every link of
//    the open main menu is the top thing at its own centre: nothing of the
//    page lies over the menu.
// 3. An old address `about/#y2020` goes to the same year on
//    `about/timeline/`. `about/` with no such hash stays where it is.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat, mkdtemp, rm } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { readBuildInfo } from '../integrations/build-info.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
// The base path of the build in dist/, from dist/build-info.json: `''` at the root.
const BASE = readBuildInfo(DIST).base.replace(/^\/$/, '');
const SERVE = Number(process.env.SERVE_PORT || 4606);
const CDP = Number(process.env.CDP_PORT || 9606);
const LOCALES = ['zh-tw', 'ja', 'en'];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (path.includes('..') || !path.startsWith(`${BASE}/`)) throw new Error('bad path');
    let file = join(DIST, path.slice(BASE.length));
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((ok) => server.listen(SERVE, '127.0.0.1', ok));

const profile = await mkdtemp(join(tmpdir(), 'controls-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const faults = [];
const report = { controls: 0, menus: 0, redirects: 0 };
try {
  let wsUrl;
  for (let i = 0; i < 50 && !wsUrl; i++) {
    await sleep(200);
    try { wsUrl = (await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* not up yet */ }
  }
  if (!wsUrl) throw new Error('Chrome did not start');
  const ws = new WebSocket(wsUrl);
  await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
  let id = 0;
  const waiting = new Map();
  let loadFired = false;
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
    else if (msg.method === 'Page.loadEventFired') loadFired = true;
  });
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const n = ++id;
    waiting.set(n, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const value = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  await send('Page.enable');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const screen = async (width, height, mobile) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  };
  // A real click at a point of the window, as a mouse does it.
  const click = async (x, y) => {
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    await sleep(60);
  };
  const open = async (path) => {
    loadFired = false;
    await send('Page.navigate', { url: `http://127.0.0.1:${SERVE}${BASE}${path}` });
    for (let i = 0; i < 150 && !loadFired; i++) await sleep(100);
    await sleep(250);
  };

  // 1. The controls that open the rest of a group, with a mouse, at 1440.
  await screen(1440, 900, false);
  for (const page of ['conservative-values/opinions/']) for (const locale of LOCALES) {
    await open(`/${locale}/${page}`);
    const count = await value(`document.querySelectorAll('main details > summary').length`);
    if (count === 0) faults.push(`/${locale}/${page}: no control to open a group`);
    for (let i = 0; i < count; i++) {
      // Put the control in the middle of the window, and find its centre.
      const at = await value(`(() => {
        const s = document.querySelectorAll('main details > summary')[${i}];
        s.scrollIntoView({ block: 'center' });
        const r = s.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = document.elementFromPoint(x, y);
        return { x, y, free: !!top && s.contains(top), over: top ? top.className || top.tagName : 'nothing', text: s.textContent.trim() };
      })()`);
      report.controls++;
      if (!at.free) { faults.push(`/${locale}/${page}: 「${at.text}」 is covered by ${at.over}`); continue; }
      await click(at.x, at.y);
      const opened = await value(`document.querySelectorAll('main details > summary')[${i}].parentElement.open`);
      if (!opened) faults.push(`/${locale}/${page}: a click on 「${at.text}」 does not open the group`);
    }
  }

  // 2. The open main menu on a phone, on the pages with a row of years.
  await screen(390, 844, true);
  for (const page of ['about/timeline/', 'conservative-values/opinions/', 'conservative-values/daily-news/']) for (const locale of LOCALES) {
    await open(`/${locale}/${page}`);
    const out = await value(`(() => {
      const menu = document.querySelector('.site-menu');
      menu.open = true;
      const links = [...menu.querySelectorAll('nav a')];
      const covered = links.filter((a) => {
        const r = a.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !top || !a.contains(top);
      }).map((a) => a.textContent.trim());
      return { links: links.length, covered };
    })()`);
    report.menus++;
    if (out.links === 0) faults.push(`/${locale}/${page}: the main menu has no link`);
    if (out.covered.length) faults.push(`/${locale}/${page}: in the open main menu, something lies over ${out.covered.join(', ')}`);
  }

  // 3. Old addresses of a year on the first 關於本會 page.
  await screen(1440, 900, false);
  for (const locale of LOCALES) {
    await open(`/${locale}/about/#y2020`);
    const moved = await value(`location.pathname + location.hash`);
    report.redirects++;
    if (moved !== `${BASE}/${locale}/about/timeline/#y2020`) faults.push(`/${locale}/about/#y2020 opens ${moved}`);
    await open(`/${locale}/about/`);
    const stays = await value(`location.pathname + location.hash`);
    if (stays !== `${BASE}/${locale}/about/`) faults.push(`/${locale}/about/ opens ${stays}`);
    await open(`/${locale}/about/#main`);
    const other = await value(`location.pathname + location.hash`);
    if (other !== `${BASE}/${locale}/about/#main`) faults.push(`/${locale}/about/#main opens ${other}`);
  }
  ws.close();
} catch (error) {
  faults.push(String(error));
} finally {
  chrome.kill();
  server.close();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
console.log(JSON.stringify({ ...report, faults }));
process.exit(faults.length ? 1 : 0);
