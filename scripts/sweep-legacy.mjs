// scripts/sweep-legacy.mjs
//
// Finds pages that www.fratwn.org still serves but legacy/ never captured.
//
// Why this exists: on 2026-09-21 the owner linked DomesticEN2020.html. It is
// live, it holds real content, and it was not in the snapshot. The audit of
// 2026-08-10 said the year archives are Chinese only. That was wrong, and it was
// wrong because the crawl behind it trusted the links it could see.
//
// So this script does two things, and neither one trusts the other:
//
//   1. It crawls. Start at the three home pages, follow every internal .html
//      link, and keep going. Day pages are not followed — legacy/daily/ already
//      holds all 2,088 of them, and following them would bury the result.
//   2. It guesses names. The old site names its files by hand and the pattern is
//      not consistent: Domestic puts the locale BEFORE the year
//      (DomesticEN2020.html), International puts it AFTER
//      (International2020EN.html). A crawl alone misses a page that nothing
//      links to, which is exactly what happened. So every combination of both
//      orders is tried, for every section and year.
//
// By default nothing is saved: the script reports. `--save` writes the pages it
// found into legacy/ under their original names, so the migration can be re-run
// after the old site is gone.
//
// A 200 that carries no `class="title"` block is NOT an archive page. It is
// reported and not saved, unless it is named in NON_ARCHIVE_KEEP below with a
// reason. That rule is what stops a stub or a holding page being filed as if it
// held events.
import { access, writeFile } from 'node:fs/promises';

export const ORIGIN = 'https://www.fratwn.org';

/** Milliseconds between requests. Same floor as scripts/fetch-daily-news.mjs. */
export const DELAY_MS = 350;

export const TIMEOUT_MS = 30_000;

export const USER_AGENT = 'fratwn-migration/1.0 (archiving fratwn.org before shutdown)';

/** The three home pages the crawl starts from. */
export const SEEDS = ['index.html', 'indexEN.html', 'indexJP.html'];

/** Section names the old site uses as filename stems. */
export const STEMS = ['Domestic', 'International', 'Conserve', 'About', 'DailyNews', 'LeftorRight'];

export const LOCALES = ['', 'EN', 'JP'];

/** The site archives events from 2018; 2026 is the current year. */
export const YEARS = Array.from({ length: 9 }, (_, i) => 2018 + i);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Every filename the site's naming habits could produce.
 *
 * Both orders are generated for every stem, not only for the stem that is known
 * to use each one. Assuming Domestic only ever writes DomesticEN2020 is the
 * same kind of assumption that hid these pages for six weeks.
 */
export function candidatePaths() {
  const out = new Set(SEEDS);
  for (const stem of STEMS) {
    for (const loc of LOCALES) {
      out.add(`${stem}${loc}.html`);
      for (const year of YEARS) {
        out.add(`${stem}${loc}${year}.html`); // locale before the year
        out.add(`${stem}${year}${loc}.html`); // locale after the year
      }
    }
  }
  return [...out].sort();
}

/**
 * A day page, or an asset. Not followed by the crawl.
 *
 * legacy/daily/ holds one file per day page already, and legacy/2020news/ holds
 * the eight statement pages. Following 2,088 day links would turn the report
 * into a list of things that are not missing.
 */
export const isDayPage = (path) => /^\d{4}news\/\d{8}\.html$/.test(path) || /^\d{8}\.html$/.test(path);

/** Internal .html links on a page, as origin-relative paths with no fragment. */
export function internalLinks(html, base = `${ORIGIN}/`) {
  const out = new Set();
  for (const m of html.matchAll(/href\s*=\s*"([^"]*)"/gi)) {
    const raw = m[1].trim();
    if (!raw || raw.startsWith('#') || /^(mailto|tel|javascript):/i.test(raw)) continue;
    let url;
    try {
      url = new URL(raw, base);
    } catch {
      continue;
    }
    if (url.origin !== ORIGIN) continue;
    const path = url.pathname.replace(/^\//, '');
    if (!/\.html$/i.test(path)) continue;
    out.add(path);
  }
  return [...out];
}

/**
 * Does this page hold event blocks?
 *
 * The archive pages mark every event title with `<p class="title">`. A 200 that
 * has none of them is the origin serving something else — a stub, a holding
 * page, a copy of the menu. Such a page is reported, never saved as an archive.
 */
export const isArchivePage = (html) => html.includes('class="title"');

/**
 * Live pages with no `class="title"` that are still kept, and why.
 *
 * Only one, and it holds no content of its own: DailyNews2025.html is a second
 * index of the 365 days of 2025, every one of which legacy/DailyNews.html
 * already lists. It is saved so the snapshot holds every file the old site
 * serves (decision 18), and it is NOT added to the day-index sources, because
 * that would count all 365 days twice.
 */
export const NON_ARCHIVE_KEEP = {
  'DailyNews2025.html':
    'a second index of the 365 days of 2025; legacy/DailyNews.html already lists every one',
};

/** Where a live path would sit in legacy/, or null when the rule is unknown. */
export function legacyPathFor(path) {
  const day = path.match(/^(?:(\d{4})news\/)?(\d{4})(\d{2})(\d{2})\.html$/);
  if (day) return `legacy/daily/${day[2]}/${day[2]}${day[3]}${day[4]}.html`;
  if (/^2020news\/[^/]+\.html$/.test(path)) return `legacy/${path}`;
  if (/^[^/]+\.html$/.test(path)) return `legacy/${path}`;
  return null;
}

export async function inSnapshot(path) {
  const local = legacyPathFor(path);
  if (!local) return false;
  try {
    await access(local);
    return true;
  } catch {
    return false;
  }
}

/** One GET. Returns the status and, for a 200, the body. */
export async function probe(path) {
  let res;
  try {
    res = await fetch(`${ORIGIN}/${path}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': USER_AGENT },
    });
  } catch (err) {
    return { path, status: 'network', note: String(err?.message ?? err) };
  }
  if (res.status !== 200) return { path, status: String(res.status) };
  const html = await res.text();
  return { path, status: '200', html, bytes: Buffer.byteLength(html) };
}

/**
 * Crawl from the seeds and try every candidate name, one request at a time.
 *
 * Returns one record per path that was requested. The caller decides what to do
 * with them; this function neither writes files nor filters out the boring ones.
 */
export async function sweep({ log = console.log, save = false } = {}) {
  const queue = [...candidatePaths()];
  const seen = new Set(queue);
  const results = [];
  const skipped = new Set(); // day pages and other links the crawl does not follow

  while (queue.length) {
    const path = queue.shift();
    const res = await probe(path);
    const local = legacyPathFor(path);
    const had = await inSnapshot(path);
    const hasTitles = res.html ? isArchivePage(res.html) : false;
    const keepable = hasTitles || path in NON_ARCHIVE_KEEP;
    let saved = false;
    if (save && res.html && !had && keepable && local) {
      await writeFile(local, res.html);
      saved = true;
    }
    results.push({
      ...res,
      html: undefined,
      hasTitles,
      inSnapshot: had,
      legacyPath: local,
      saved,
    });
    log(
      `${res.status.padEnd(7)} ${path}${res.status === '200' ? ` (${res.bytes} bytes)` : ''}${saved ? ` -> ${local}` : ''}`,
    );

    if (res.html) {
      for (const link of internalLinks(res.html)) {
        if (seen.has(link)) continue;
        seen.add(link);
        if (isDayPage(link)) {
          skipped.add(link);
          continue;
        }
        queue.push(link);
      }
    }
    await sleep(DELAY_MS);
  }

  return { results, skipped: [...skipped].sort() };
}

export async function main(argv = process.argv.slice(2)) {
  const save = argv.includes('--save');
  const { results, skipped } = await sweep({ save });
  const live = results.filter((r) => r.status === '200');
  const missing = live.filter((r) => !r.inSnapshot);

  console.log('');
  console.log(`requested ${results.length} paths; ${live.length} returned 200`);
  console.log(`${skipped.length} day-page links were not followed (legacy/daily/ has them)`);
  console.log('');
  console.log(`LIVE BUT NOT IN legacy/ — ${missing.length}`);
  for (const r of missing.sort((a, b) => a.path.localeCompare(b.path))) {
    const note = r.hasTitles
      ? 'archive page'
      : r.path in NON_ARCHIVE_KEEP
        ? `no class="title" — kept anyway: ${NON_ARCHIVE_KEEP[r.path]}`
        : 'NO class="title" — NOT an archive page, not saved';
    console.log(`  ${r.path}  ${r.bytes} bytes  ${note}${r.saved ? '  SAVED' : ''}`);
  }
  if (!save) console.log('\nNothing was saved. Re-run with --save to write these into legacy/.');
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
