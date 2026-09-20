// scripts/fetch-publications.mjs
// Copies the PDFs the new site serves from the old site into
// src/assets/publications/.
//
// Two lists, one directory:
//   1. the 出版品 row on the About page — the charter, the magazine issues and
//      a booklet per forum (16 files, decision 17)
//   2. the PDFs that 保守觀點 cards link, in all three locales (8 files, two of
//      which are already in list 1)
//
// Why copy at all: decision 18. The old site is shut down at launch, so a
// deep link to www.fratwn.org becomes a dead link. Decision 17 chose the
// deep link and says so; decision 18 reverses that part of it.
//
// The list comes from legacy/About.html's `#PC` tree, not from
// src/lib/publications.ts. That keeps one source — the snapshot of the old
// page — for both this script and tests/publications.test.ts, so the two
// cannot drift. `#mobile` is ignored: it stopped being updated in 2021 and
// two of its ten links disagree with `#PC` (decision 17).
//
// FRAregulation2020.pdf is not fetched. It appears only in the `#mobile`
// tree, it returns 403 on the live site, and FRAregulation2024.pdf is the
// later charter. Nothing is lost.
//
// Re-runnable: a file already on disk with a non-zero size is skipped.
//
// Run: `node scripts/fetch-publications.mjs`, or `npm run publications`.
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';
import { parseOpinions, SOURCES as OPINION_SOURCES } from './extract-opinions.mjs';

const ORIGIN = 'https://www.fratwn.org';
const OUT_DIR = 'src/assets/publications';

/** The PDF buttons of the legacy desktop tree, in their page order. */
function legacyPublications() {
  const { document } = parseHTML(readFileSync('legacy/About.html', 'utf8'));
  const root = document.querySelector('#PC');
  if (!root) throw new Error('legacy/About.html has no #PC tree.');
  return [...root.querySelectorAll('a[href]')]
    .map((a) => a.getAttribute('href').replace(/\s+/g, ''))
    .filter((href) => /\.pdf$/i.test(href))
    .map((href) => href.replace(/^images\//i, ''));
}

function onDiskSize(path) {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
}

/**
 * The PDFs the 保守觀點 cards link, across all three legacy Conserve pages.
 *
 * Read through parseOpinions() rather than with a second regex, so this list
 * and src/content/opinions/*.yaml can never disagree about which files are
 * needed. classify() returns a bare filename for `kind: pdf`, which is exactly
 * the name under src/assets/publications/ that OpinionList.astro resolves.
 *
 * Eight distinct files. 20190317.pdf and EnterpSpirit.pdf are also in the
 * About list above, so they arrive with it; the other six are new here.
 */
function opinionPdfs() {
  const names = new Set();
  for (const { file } of OPINION_SOURCES) {
    for (const card of parseOpinions(readFileSync(file, 'utf8'))) {
      if (card.kind === 'pdf') names.add(card.href);
    }
  }
  return [...names].sort();
}

// About's list first, in its page order, then the opinion PDFs the first list
// does not already cover. A file is fetched once.
const publications = legacyPublications();
const seen = new Set(publications);
const files = [...publications, ...opinionPdfs().filter((f) => !seen.has(f))];
mkdirSync(OUT_DIR, { recursive: true });

let fetched = 0;
let skipped = 0;
let bytes = 0;
const failures = [];

for (const file of files) {
  const target = join(OUT_DIR, file);
  const have = onDiskSize(target);
  if (have > 0) {
    skipped += 1;
    bytes += have;
    console.log(`skip   ${file} (${(have / 1e6).toFixed(1)} MB already on disk)`);
    continue;
  }

  const url = `${ORIGIN}/images/${file}`;
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    failures.push({ file, reason: String(error) });
    console.error(`ERROR  ${file}: ${error}`);
    continue;
  }

  if (!response.ok) {
    failures.push({ file, reason: `HTTP ${response.status}` });
    console.error(`ERROR  ${file}: HTTP ${response.status}`);
    continue;
  }

  const body = Buffer.from(await response.arrayBuffer());

  // Never write an empty file or an error page dressed as a PDF: a truncated
  // download here would pass the "file exists" test and break in a reader.
  if (body.length === 0 || body.subarray(0, 5).toString('latin1') !== '%PDF-') {
    failures.push({ file, reason: `not a PDF (${body.length} bytes)` });
    console.error(`ERROR  ${file}: not a PDF (${body.length} bytes)`);
    continue;
  }

  writeFileSync(target, body);
  fetched += 1;
  bytes += body.length;
  console.log(`fetch  ${file} (${(body.length / 1e6).toFixed(1)} MB)`);
}

console.log(
  `\n${files.length} listed, ${fetched} fetched, ${skipped} already there, ` +
    `${failures.length} failed. ${(bytes / 1e6).toFixed(1)} MB in ${OUT_DIR}.`,
);

if (failures.length > 0) {
  for (const f of failures) console.error(`failed: ${f.file} — ${f.reason}`);
  process.exit(1);
}
