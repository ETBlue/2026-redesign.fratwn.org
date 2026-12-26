// scripts/check-phone-width.mjs
// Checks the built site on a phone, in headless Chrome with phone emulation
// (390 × 844, mobile mode). Build first (`npm run build`), then:
//   node scripts/check-phone-width.mjs          prints one JSON line; exit 1 on a fault
// It serves dist/ on SERVE_PORT (4605) and drives Chrome on CDP_PORT (9605).
// A page that did not load fully is a fault too: the page itself or one of
// its files did not answer 200, or no stylesheet loaded (browser-session.mjs).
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
import { fileURLToPath } from 'node:url';
import { readBuildInfo } from '../integrations/build-info.mjs';
import { startBrowser } from './browser-session.mjs';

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

const faults = [];
const report = { pages: 0, widest: WIDTH, jumps: 0, tabs: 0, years: 0 };
let browser;
try {
  browser = await startBrowser({ dist: DIST, base: BASE, servePort: SERVE, cdpPort: CDP, name: 'phone' });
  const { send, value, open } = browser;
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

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
} catch (error) {
  faults.push(String(error));
} finally {
  // The load faults of every opened page: a page without its files proves nothing.
  const loads = await browser?.close();
  if (loads) {
    faults.push(...loads.faults);
    report.requests = loads.requests;
    report.otherOrigins = loads.otherOrigins;
  }
}
console.log(JSON.stringify({ ...report, faults }));
process.exit(faults.length ? 1 : 0);
