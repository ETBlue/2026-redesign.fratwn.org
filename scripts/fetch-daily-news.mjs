// scripts/fetch-daily-news.mjs
//
// Downloads the 2,225 十分鐘知天下 day pages listed in
// src/content/daily-news/archive.yaml and files them under
// legacy/daily/{YYYY}/{YYYYMMDD}.html.
//
// The old origin is being shut down. Once it is gone this snapshot is the only
// copy, so the HTML is committed, exactly like the rest of legacy/. The second
// extractor (Task 6) reads these files, never the network.
//
// The crawl is polite and resumable: one request at a time, a pause between
// requests, and a file already on disk is not fetched again. Several runs are
// fine; each run picks up where the last one stopped.
import yaml from 'js-yaml';
import { readFile, writeFile, mkdir, rename, rm, stat, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const ARCHIVE = 'src/content/daily-news/archive.yaml';

/**
 * Pages are written into STAGING while the crawl runs and moved into FINAL only
 * once every URL is accounted for.
 *
 * The reason is other people: another worker reads legacy/daily/ and must never
 * see a directory that is half a crawl. Either the snapshot is complete or it is
 * not there at all.
 */
export const STAGING = 'legacy/daily-tmp';
export const FINAL = 'legacy/daily';

/** Failures survive between runs here, so the report can be written at the end. */
export const STATE = join(STAGING, 'state.json');

export const REPORT = 'docs/daily-news-fetch-report.md';

/** Milliseconds between requests. The task floor is 300; this leaves headroom. */
export const DELAY_MS = 350;

/** A request that hangs is a failure like any other. */
export const TIMEOUT_MS = 30_000;

/** A real day page is 10–25 KB. Anything this small is a stub, not a page. */
export const MIN_BYTES = 1000;

/**
 * Every day page carries the 焦點 heading, in every year sampled (2020 through
 * 2026). A 200 response without it is the origin serving something else — a soft
 * 404, a holding page — and must not be saved as if it were news.
 */
export const MARKER = '焦點';

/** Ten failures in a row means the origin is down, not that ten pages are lost. */
export const GIVE_UP_AFTER = 10;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** `2026-08-10` → `2026/20260810.html`. The directory is the year, as in legacy/. */
export function filePath(date) {
  const [y, m, d] = date.split('-');
  return join(y, `${y}${m}${d}.html`);
}

/**
 * Where the old site serves each day. archive.yaml holds dates only, so the old
 * path comes from the redirect index that scripts/extract-daily-news.mjs writes
 * next to it.
 */
export const DAY_INDEX = 'src/lib/daily-news-index.json';
export const ORIGIN = 'https://www.fratwn.org';

export async function readArchive(file = ARCHIVE, indexFile = DAY_INDEX) {
  const doc = yaml.load(await readFile(file, 'utf8'));
  const items = doc?.items ?? [];
  if (!items.length) throw new Error(`${file}: no items`);
  const index = JSON.parse(await readFile(indexFile, 'utf8'));
  const legacy = new Map(index.days.map((d) => [d.date, d.legacy]));
  return items.map((item) => {
    if (item.href) return item;
    const path = legacy.get(item.date);
    if (!path) throw new Error(`${indexFile}: no old path for ${item.date}`);
    return { ...item, href: `${ORIGIN}/${path}` };
  });
}

/** Size in bytes, or 0 when the file is not there. */
async function sizeOf(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
}

/**
 * Where this day already sits, if anywhere: a finished file in legacy/daily/, or
 * one downloaded by an earlier run and still staged. Either one is kept.
 */
async function alreadyHave(rel) {
  for (const dir of [FINAL, STAGING]) {
    const path = join(dir, rel);
    if ((await sizeOf(path)) > MIN_BYTES) return path;
  }
  return null;
}

async function loadState() {
  try {
    return JSON.parse(await readFile(STATE, 'utf8'));
  } catch {
    return { failures: {} };
  }
}

async function saveState(state) {
  await mkdir(STAGING, { recursive: true });
  await writeFile(STATE, JSON.stringify(state, null, 2) + '\n');
}

/**
 * One attempt. Returns the HTML, or a reason it is not usable.
 *
 * Nothing is written here. A body is only a candidate until the caller has seen
 * the status, the size and the marker.
 */
async function attempt(url) {
  let res;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        // A generic agent. It names no person and no project.
        'user-agent': 'Mozilla/5.0 (site-check)',
      },
    });
  } catch (err) {
    return { ok: false, status: 'network', note: String(err?.message ?? err) };
  }

  if (res.status !== 200) return { ok: false, status: String(res.status) };

  const html = await res.text();
  if (Buffer.byteLength(html) <= MIN_BYTES) {
    return { ok: false, status: '200', note: `too small (${Buffer.byteLength(html)} bytes)` };
  }
  if (!html.includes(MARKER)) {
    return { ok: false, status: '200', note: `no ${MARKER} — not a day page` };
  }
  return { ok: true, html };
}

/**
 * The request, then one retry. The retry's result is what gets recorded: if the
 * page is still missing on the second try, the second try is the current truth.
 */
async function fetchDay(url) {
  const first = await attempt(url);
  if (first.ok) return first;
  await sleep(DELAY_MS);
  return attempt(url);
}

/** Every .html under a directory, as year-relative paths. */
async function listHtml(dir) {
  const out = [];
  let years;
  try {
    years = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const y of years) {
    if (!y.isDirectory()) continue;
    for (const f of await readdir(join(dir, y.name))) {
      if (f.endsWith('.html')) out.push(join(y.name, f));
    }
  }
  return out;
}

/** Moves the staged pages into legacy/daily/ and removes the staging directory. */
async function finalize() {
  const staged = await listHtml(STAGING);
  for (const rel of staged) {
    const to = join(FINAL, rel);
    await mkdir(dirname(to), { recursive: true });
    await rename(join(STAGING, rel), to);
  }
  await rm(STAGING, { recursive: true, force: true });
  return staged.length;
}

function reportText({ total, saved, failures, bytes, byYear }) {
  const rows = Object.entries(failures).sort(([a], [b]) => a.localeCompare(b));
  const mb = (bytes / 1024 / 1024).toFixed(1);
  const years = Object.entries(byYear).sort(([a], [b]) => a.localeCompare(b));

  const lines = [
    '# 十分鐘知天下 — day page fetch report',
    '',
    '> Written by `scripts/fetch-daily-news.mjs` (`npm run daily-news:fetch`).',
    '> Do not edit by hand.',
    '',
    `The script read ${total} URLs from \`${ARCHIVE}\` and saved each page it could`,
    `get to \`${FINAL}/{YYYY}/{YYYYMMDD}.html\`.`,
    '',
    '## Counts',
    '',
    '| | Count |',
    '|---|---|',
    `| URLs in \`archive.yaml\` | ${total} |`,
    `| Pages saved | ${saved} |`,
    `| URLs that failed | ${rows.length} |`,
    `| Saved + failed | ${saved + rows.length} |`,
    '',
    `Total size on disk: **${mb} MB** of HTML. \`du -sh ${FINAL}\` reports a larger`,
    'number because it counts whole filesystem blocks, and these files are small.',
    '',
    '## Pages per year',
    '',
    '| Year | Pages saved |',
    '|---|---|',
    ...years.map(([y, n]) => `| ${y} | ${n} |`),
    '',
  ];

  if (rows.length) {
    lines.push(
      '## Pages the old site no longer serves',
      '',
      'Each row is a day listed in the index whose page did not come back with a',
      'usable 200 response. These are gaps in the old site itself, not gaps made',
      'here. Task 11 lists them as the allowed exceptions in the coverage test.',
      '',
      '| Date | URL | HTTP status | Note |',
      '|---|---|---|---|',
    );
    for (const [date, f] of rows) {
      lines.push(`| ${date} | \`${f.url}\` | ${f.status} | ${f.note ?? ''} |`);
    }
    lines.push('');
  } else {
    lines.push('## Failures', '', 'None. Every URL in `archive.yaml` returned a day page.', '');
  }

  return lines.join('\n');
}

async function totalBytes(dir) {
  let sum = 0;
  for (const rel of await listHtml(dir)) sum += await sizeOf(join(dir, rel));
  return sum;
}

export async function fetchAll({ limit = Infinity } = {}) {
  const items = await readArchive();
  const state = await loadState();

  let fetched = 0;
  let skipped = 0;
  let streak = 0;
  let stopped = false;

  for (const item of items) {
    const rel = filePath(item.date);

    if (await alreadyHave(rel)) {
      skipped += 1;
      // A day that is on disk is no longer a failure, whatever an earlier run said.
      delete state.failures[item.date];
      continue;
    }
    if (fetched >= limit) break;

    const res = await fetchDay(item.href);

    if (res.ok) {
      const to = join(STAGING, rel);
      await mkdir(dirname(to), { recursive: true });
      await writeFile(to, res.html);
      delete state.failures[item.date];
      fetched += 1;
      streak = 0;
    } else {
      state.failures[item.date] = { url: item.href, status: res.status, note: res.note };
      streak += 1;
      console.warn(`FAIL ${item.date} ${res.status} ${res.note ?? ''}`);
      if (streak >= GIVE_UP_AFTER) {
        stopped = true;
        console.error(
          `\nStopping: ${GIVE_UP_AFTER} requests in a row failed. ` +
            `The origin is probably down or blocking. Nothing was moved into ${FINAL}.`,
        );
        break;
      }
    }

    if (fetched % 50 === 0 && res.ok) {
      await saveState(state);
      console.log(`… ${fetched} fetched, ${skipped} already had, ${Object.keys(state.failures).length} failed`);
    }
    await sleep(DELAY_MS);
  }

  await saveState(state);

  const accounted = skipped + fetched + Object.keys(state.failures).length;
  const done = !stopped && accounted >= items.length;

  console.log(
    `\n${fetched} fetched, ${skipped} already on disk, ` +
      `${Object.keys(state.failures).length} failed, ${items.length} in the archive`,
  );

  if (!done) {
    console.log(
      stopped
        ? 'Run the script again once the origin answers.'
        : `${items.length - accounted} URLs still to go — run the script again.`,
    );
    return { done: false, fetched, skipped, failures: state.failures };
  }

  const moved = await finalize();
  const files = await listHtml(FINAL);
  const saved = files.length;
  const bytes = await totalBytes(FINAL);
  const byYear = files.reduce((acc, rel) => {
    const y = rel.split('/')[0];
    return { ...acc, [y]: (acc[y] ?? 0) + 1 };
  }, {});

  await mkdir(dirname(REPORT), { recursive: true });
  await writeFile(
    REPORT,
    reportText({ total: items.length, saved, failures: state.failures, bytes, byYear }),
  );

  console.log(`moved ${moved} files into ${FINAL}; ${saved} pages, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
  console.log(`wrote ${REPORT}`);
  return { done: true, saved, failures: state.failures, bytes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv.find((a) => a.startsWith('--limit='));
  await fetchAll({ limit: arg ? Number(arg.split('=')[1]) : Infinity });
}
