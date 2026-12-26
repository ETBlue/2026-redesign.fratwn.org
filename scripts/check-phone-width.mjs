// scripts/check-phone-width.mjs
// Checks the built site on a phone, in headless Chrome with phone emulation
// (390 × 844, mobile mode). Build first (`npm run build`), then:
//   node scripts/check-phone-width.mjs          prints one JSON line; exit 1 on a fault
// It serves dist/ on SERVE_PORT (4605) and drives Chrome on CDP_PORT (9605).
//
// 1. No page is wider than the screen. A phone browser sizes its layout
//    window to the widest thing on the page, even when `overflow: clip`
//    hides it. Sticky rows and links to a place on the page then work
//    against that larger window and miss. For each page of the sample it
//    reads `document.documentElement.scrollWidth` and `window.innerWidth`:
//    both must be 390.
// 2. On the first 關於本會 page every year link lands on its year, with the
//    older years folded and unfolded, and the marked year is on the screen
//    (the row of years scrolls sideways).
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
const SERVE = Number(process.env.SERVE_PORT || 4605);
const CDP = Number(process.env.CDP_PORT || 9605);
const WIDTH = 390;
const HEIGHT = 844;

// One page of each kind, in the three locales.
const KINDS = ['', 'about/', 'about/timeline/', 'about/roster/', 'about/publications/', 'domestic/', 'domestic/2025/', 'international/', 'international/jp/',
  'conservative-values/', 'conservative-values/opinions/', 'conservative-values/left-or-right/', 'conservative-values/daily-news/', 'conservative-values/daily-news/2025/', 'conservative-values/daily-news/2024-05-10/',
  'events/2019-08-31-j-cpac/'];
const PAGES = ['zh-tw', 'ja', 'en'].flatMap((l) => KINDS.map((k) => `/${l}/${k}`));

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

const profile = await mkdtemp(join(tmpdir(), 'phone-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const faults = [];
const report = { pages: 0, widest: WIDTH, jumps: 0, tabs: 0, years: 0 };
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
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const open = async (path) => {
    loadFired = false;
    await send('Page.navigate', { url: `http://127.0.0.1:${SERVE}${BASE}${path}` });
    for (let i = 0; i < 150 && !loadFired; i++) await sleep(100);
    await sleep(250);
  };

  // 1. The width of every page of the sample.
  for (const path of PAGES) {
    await open(path);
    // `tabs`: the links of the section's submenu in the light strip. `out`: how many of them are not whole on the screen.
    const m = await value(`(() => {
      const tabs = [...document.querySelectorAll('main > .tab-strip:first-child a')];
      const out = tabs.filter((a) => { const r = a.getBoundingClientRect(); return r.width === 0 || r.left < 0 || r.right > window.innerWidth; }).length;
      // The row of years: one line, no two years touch, and the active year
      // is whole on the screen when the page opens (the row scrolls sideways).
      const yearLinks = [...document.querySelectorAll('.tl-years-list a')];
      const years = yearLinks.map((a) => a.getBoundingClientRect());
      const active = yearLinks.filter((a) => a.hasAttribute('aria-current')).map((a) => a.getBoundingClientRect());
      const yearsOut = active.filter((r) => r.width === 0 || r.left < 0 || r.right > window.innerWidth).length
        + years.filter((r) => Math.abs(r.top - years[0].top) > 1).length;
      const yearsTouch = years.filter((r, i) => i > 0 && r.left < years[i - 1].right - 0.5).length;
      return { title: document.title, scroll: document.documentElement.scrollWidth, inner: window.innerWidth, height: window.innerHeight, tabs: tabs.length, out, years: years.length, yearsOut, yearsTouch };
    })()`);
    report.pages++;
    report.widest = Math.max(report.widest, m.scroll, m.inner);
    if (!m.title) faults.push(`${path}: the page did not load`);
    report.tabs += m.tabs;
    report.years += m.years;
    if (m.yearsOut > 0 || m.yearsTouch > 0) faults.push(`${path}: of the ${m.years} years of the row, ${m.yearsOut} are off the row's one line or active but not whole on the screen, and ${m.yearsTouch} lie over the one before`);
    if (m.out > 0) faults.push(`${path}: ${m.out} of the ${m.tabs} submenu links are not whole on the screen`);
    if (m.scroll !== WIDTH || m.inner !== WIDTH || m.height !== HEIGHT) faults.push(`${path}: scrollWidth ${m.scroll}, window ${m.inner} × ${m.height} (must be ${WIDTH} × ${HEIGHT})`);
  }

  // 2. The year links of the two pages that have a row of years inside the page.
  for (const page of ['about/timeline/', 'conservative-values/opinions/']) for (const locale of ['zh-tw', 'ja', 'en']) {
    // 大事紀 has no fold. 保守觀點 is checked folded and unfolded.
    for (const unfold of page === 'about/timeline/' ? [false] : [false, true]) {
      await open(`/${locale}/${page}`);
      const result = await value(`(async () => {
        const out = [];
        if (${unfold}) document.querySelectorAll('main details').forEach((d) => { d.open = true; });
        const nav = document.querySelector('.tl-years');
        const links = [...nav.querySelectorAll('a[href^="#y"]')];
        for (const a of links) {
          location.hash = a.getAttribute('href');
          await new Promise((r) => setTimeout(r, 120));
          const target = document.querySelector(a.getAttribute('href'));
          const top = target.getBoundingClientRect().top;
          const bar = nav.getBoundingClientRect().bottom;
          const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
          // The year starts just under the row of years (or the page has ended).
          if (!atEnd && (top < bar - 2 || top > bar + 24)) out.push(a.dataset.year + ' lands ' + Math.round(top - bar) + ' px from the row of years');
          // The active mark: one year, the one that was asked for (or the oldest when the page has ended).
          await new Promise((r) => setTimeout(r, 80));
          const marked = [...nav.querySelectorAll('a[aria-current]')].map((x) => x.dataset.year);
          const want = atEnd ? links[links.length - 1].dataset.year : a.dataset.year;
          // The mark's segment lies on the row's lower edge and is inside the row.
          const cur = nav.querySelector('a[aria-current]');
          if (cur) {
            const seg = getComputedStyle(cur, '::after');
            const box = cur.getBoundingClientRect();
            // The row scrolls sideways: the marked year is whole on the screen.
            if (box.left < -0.5 || box.right > window.innerWidth + 0.5) out.push('the marked year ' + cur.dataset.year + ' is not whole on the screen (' + Math.round(box.left) + ' to ' + Math.round(box.right) + ')');
            if (seg.height !== '2px' || Math.abs(box.bottom - nav.getBoundingClientRect().bottom) > 0.5) out.push('the segment of ' + cur.dataset.year + ' is not on the lower edge of the row of years');
          }
          if (window.scrollY > 0 && nav.getBoundingClientRect().top <= 0 && !nav.hasAttribute('data-stuck')) out.push('the row of years is stuck after a jump to ' + a.dataset.year + ' but is not marked as stuck');
          if (marked.length !== 1 || marked[0] !== want) out.push('after a jump to ' + a.dataset.year + ' the active year is ' + JSON.stringify(marked) + ', not ' + want);
        }
        return { faults: out, links: links.length };
      })()`);
      report.jumps += result.links;
      for (const f of result.faults) faults.push(`/${locale}/${page} (${unfold ? 'unfolded' : 'folded'}): ${f}`);
    }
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
