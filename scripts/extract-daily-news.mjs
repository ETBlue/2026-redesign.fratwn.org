// scripts/extract-daily-news.mjs
//
// Turns the seven 十分鐘知天下 index pages — legacy/DailyNews.html plus the six
// legacy/DailyNews20YY.html yearly archives — into one checked-in list of the
// 2,225 day pages, src/content/daily-news/archive.yaml.
//
// The archive holds dates and nothing else. The day pages are migrated too
// (decision 19), and the index page builds each link from the date, so no URL
// is written into the YAML. What the old URL was still matters for the redirect
// stubs, so it is kept — as a path with no origin — in src/lib/daily-news-index.json.
//
// Unlike opinions, this archive exists in Traditional Chinese only — there is no
// DailyNewsEN.html or DailyNewsJP.html — so there is one list, shown in all
// three locales, with the dates formatted per locale at render time.
import { parseHTML } from 'linkedom';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';

/**
 * DailyNews.html is the live index and covers 2026 (it also held 2025 until the
 * old site moved that year into DailyNews2025.html); each yearly file
 * covers exactly its own year. `expected` counts only day links — see
 * DailyNews2020.html below, where that is emphatically not the same as "links
 * on the page".
 */
export const SOURCES = [
  { file: 'legacy/DailyNews.html', expected: 359 },
  { file: 'legacy/DailyNews2025.html', expected: 365 },
  { file: 'legacy/DailyNews2024.html', expected: 366 },
  { file: 'legacy/DailyNews2023.html', expected: 365 },
  { file: 'legacy/DailyNews2022.html', expected: 365 },
  { file: 'legacy/DailyNews2021.html', expected: 356 },
  { file: 'legacy/DailyNews2020.html', expected: 49 },
];

export const EXPECTED_TOTAL = 2225;

/**
 * The archive is not every calendar day. 2021 is nine days short, 2020 starts in
 * November, and 2026 ends on the 25th of December — the days missing here are
 * missing from the live site too, so none of them may be synthesised.
 */
export const EXPECTED_BY_YEAR = {
  2026: 359,
  2025: 365,
  2024: 366,
  2023: 365,
  2022: 365,
  2021: 356,
  2020: 49,
};

/**
 * hrefs are authored with literal padding *inside* the attribute —
 * `href="\t20260810\n.html"` — so whitespace is stripped rather than trimmed,
 * exactly as in extract-opinions.mjs. A .trim() here leaves every single one of
 * the 2,225 URLs with a newline in the middle of it.
 */
export const tighten = (s) => (s ?? '').replace(/\s+/g, '');

/**
 * The two shapes a day link takes: `20260810.html` at the site root in
 * DailyNews.html, and `2024news/20241231.html` in the yearly files. Both resolve
 * live; the difference is only where the old site filed them.
 */
export const DAY_HREF = /^(?:(\d{4})news\/)?(\d{8})\.html$/;

const isRealDate = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};

/**
 * One anchor's href → the day it points at, or null if it is not a day page.
 *
 * Returning null is a real outcome, not an error case: DailyNews2020.html lists
 * 126 entries in the same `div.daily` markup, but 77 of them link to articles on
 * peoplenews.tw rather than to a page on this site. Those are not day pages, so
 * they are not part of this archive. See the note in extract() below.
 *
 * Anything that *is* shaped like a day page but carries an impossible date
 * throws instead, because that can only mean the source changed under us.
 */
export function dayLink(rawHref) {
  const href = tighten(rawHref);
  const m = href.match(DAY_HREF);
  if (!m) return null;

  const [prefix, stamp] = [m[1], m[2]];
  const [y, mo, d] = [+stamp.slice(0, 4), +stamp.slice(4, 6), +stamp.slice(6, 8)];

  if (y < 2000 || y > 2099 || !isRealDate(y, mo, d)) {
    throw new Error(`${href}: looks like a day page but ${stamp} is not a real date`);
  }
  if (prefix && prefix !== stamp.slice(0, 4)) {
    throw new Error(`${href}: filed under ${prefix}news/ but dated ${stamp}`);
  }

  return {
    date: `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}`,
    // The old path, with no origin on it. It is the key the redirect stub is
    // written at, never a link: the old origin goes away at launch.
    legacy: href,
  };
}

/**
 * The day links, and nothing else on the page.
 *
 * `div.daily` is the class the legacy stylesheet gives a day tile. It is the
 * only thing separating those anchors from the nav at the top and the year
 * buttons at the bottom — the latter link DailyNews2024.html and would sail
 * straight through an href-only filter, since `2024` is four digits too.
 */
export function parseDailyNews(html) {
  const { document } = parseHTML(html);
  const anchors = [...document.querySelectorAll('a')].filter((a) => a.querySelector('div.daily'));

  const days = [];
  let skipped = 0;
  for (const a of anchors) {
    const day = dayLink(a.getAttribute('href'));
    if (day) days.push(day);
    else skipped += 1;
  }
  return { days, skipped, anchors: anchors.length };
}

/**
 * Hand-rolled for the same reason as the opinions list: dates must come out
 * quoted. An unquoted 2026-08-10 is a native timestamp under YAML 1.1, and the
 * schema rejects Date objects on purpose.
 */
export function toYaml(items) {
  const lines = [
    '# src/content/daily-news/archive.yaml',
    '# Generated by scripts/extract-daily-news.mjs from legacy/DailyNews*.html.',
    '# Do not edit by hand.',
    '#',
    `# ${items.length} day pages, newest first. Dates only: each day has a page in`,
    '# this site, and the index builds its link from the date.',
    'items:',
  ];
  for (const it of items) {
    // Always quoted. See above.
    lines.push(`  - date: "${it.date}"`);
  }
  return lines.join('\n') + '\n';
}

/**
 * Where the redirect stubs for the old day URLs come from.
 *
 * src/lib/legacy-map.ts is plain TypeScript that the tests import without an
 * Astro runtime, so it cannot read archive.yaml — it reads this JSON, the same
 * way it reads event-index.json and article-index.json.
 *
 * Each entry gives the old path with no origin on it (`20260810.html` or
 * `2024news/20241231.html`), because that path is the key the stub endpoint
 * writes the file at. `missing` lists the dates the index links but no day page
 * exists for; their stubs go to the archive index instead of to a page that is
 * not there.
 */
export const DAY_INDEX_PATH = 'src/lib/daily-news-index.json';

/** The day pages that were actually written, as a Set of ISO dates. */
export async function daysOnDisk(dir = 'src/content/daily-news/days') {
  const dates = new Set();
  let years = [];
  try {
    years = (await readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory());
  } catch {
    return dates;
  }
  for (const year of years) {
    for (const file of await readdir(`${dir}/${year.name}`)) {
      const m = file.match(/^(\d{4})(\d{2})(\d{2})\.yaml$/);
      if (m) dates.add(`${m[1]}-${m[2]}-${m[3]}`);
    }
  }
  return dates;
}

export function toDayIndex(items, missing) {
  const days = items.map((it) => ({ date: it.date, legacy: it.legacy }));
  return `${JSON.stringify({ days, missing }, null, 2)}\n`;
}

export async function extract() {
  await mkdir('src/content/daily-news', { recursive: true });

  const all = [];
  const report = [];

  for (const { file, expected } of SOURCES) {
    const { days, skipped, anchors } = parseDailyNews(await readFile(file, 'utf8'));

    if (days.length !== expected) {
      throw new Error(
        `${file}: found ${days.length} day links, expected ${expected}. ` +
          `Either the legacy snapshot changed or the div.daily selector stopped matching.`,
      );
    }

    all.push(...days);
    report.push({ file, days: days.length, skipped, anchors });
  }

  const seen = new Set();
  for (const d of all) {
    if (seen.has(d.date)) throw new Error(`${d.date} appears in more than one index file`);
    seen.add(d.date);
  }

  if (all.length !== EXPECTED_TOTAL) {
    throw new Error(`found ${all.length} day pages in total, expected ${EXPECTED_TOTAL}`);
  }

  // ISO dates sort lexicographically, so newest-first needs no Date parsing.
  all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const byYear = all.reduce((acc, d) => {
    const y = d.date.slice(0, 4);
    return { ...acc, [y]: (acc[y] ?? 0) + 1 };
  }, {});
  for (const [year, expected] of Object.entries(EXPECTED_BY_YEAR)) {
    if (byYear[year] !== expected) {
      throw new Error(`${year}: found ${byYear[year] ?? 0} day pages, expected ${expected}`);
    }
  }

  await writeFile('src/content/daily-news/archive.yaml', toYaml(all));

  // The redirect-stub index. Written here rather than by the day extractor
  // because the *index* is what knows which of the two old URL shapes each day
  // was filed under; the day files are named by date alone.
  const onDisk = await daysOnDisk();
  const missing = all.map((d) => d.date).filter((d) => !onDisk.has(d)).sort();
  await writeFile(DAY_INDEX_PATH, toDayIndex(all, missing));

  for (const r of report) {
    console.log(
      `${r.file}: ${r.days} day pages` +
        // The 77 skipped anchors are all in DailyNews2020.html: 2020 editions
        // published on peoplenews.tw before the day pages existed, listed in the
        // same markup. They are not pages of this archive, so they are not in
        // it — but a silent 77 would be indistinguishable from a broken parse.
        (r.skipped ? ` (+${r.skipped} non-day links skipped of ${r.anchors})` : ''),
    );
  }
  console.log(
    `total ${all.length}: ` +
      Object.entries(byYear)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([y, n]) => `${y}=${n}`)
        .join(' '),
  );
  console.log(
    `wrote ${DAY_INDEX_PATH}: ${all.length} redirect targets` +
      (missing.length ? `, ${missing.length} with no day page (${missing.join(', ')})` : ''),
  );
  return { items: all, report, byYear, missing };
}

if (import.meta.url === `file://${process.argv[1]}`) await extract();
