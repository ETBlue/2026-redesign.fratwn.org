// scripts/generate-slugs.mjs
//
// Propose one English slug per dated page, and write docs/slug-review.md for
// the owner to check (decision 22, plan Task 4 step 2).
//
// This script PROPOSES. It writes nothing into src/content/. The owner reviews
// the table first; a later step applies their corrections and freezes the
// slugs into each event.yaml and article.yaml.
//
// Where the English comes from, per page:
//   1. en.md's title, when the page has one — 6 of the 54 events do.
//   2. ENGLISH_OVERRIDES below, a hand translation written for this migration.
//      Every Chinese-only page needs one, and a few of the en.md titles get one
//      too when the real title is a full sentence that makes an unreadable URL.
//
// Two things are removed before slugifying, because the URL already carries
// them or they carry nothing:
//   - the organisation's name (FRA / Formosa Republican Association). Every
//     event is 福和會's, so "fra" in all 54 slugs is noise.
//   - a four-digit year equal to the page's own year. The URL starts with the
//     full date, so "2025" twice in one URL helps nobody.
// The review table shows the untouched English source next to the slug, so
// both removals are visible.
//
// Run: node scripts/generate-slugs.mjs
import { readFile, readdir, writeFile } from 'node:fs/promises';
import yaml from 'js-yaml';
import { dedupeSlugs, slugify } from '../src/lib/slug-rule.mjs';

const EVENTS_DIR = 'src/content/events';
const ARTICLES_DIR = 'src/content/articles';
const REVIEW = 'docs/slug-review.md';

/**
 * Hand translations, keyed by directory id.
 *
 * `text` is the English the slug is built from. `from` says where it came
 * from, and goes straight into the review table:
 *   - "translated"          — no en.md; the meaning of the Chinese title,
 *                             written out in English.
 *   - "en.md (shortened)"   — an en.md title too long or too wordy for a URL.
 *   - "en.md (reworded)"    — an en.md title reworded to match its siblings.
 *
 * Names of people, places and organisations keep their normal English form:
 * 日本 -> Japan, 北海道 -> Hokkaido, 台灣晉陞太空科技 -> TiSPACE,
 * 怪怪貿易 -> G&G Armament, 曹興誠 -> Robert Tsao, 龐培歐 -> Pompeo.
 */
const ENGLISH_OVERRIDES = {
  // --- events, Chinese only ---
  20181210: { text: 'Founding press conference', from: 'translated' },
  20190317: { text: "Taiwan's lost economic policy forum", from: 'translated' },
  20190822: { text: 'G and G Armament visit', from: 'translated' },
  20191027: { text: 'Constitutional seminar', from: 'translated' },
  '20191027-2': { text: 'Celebration banquet', from: 'translated' },
  20191214: { text: 'Japan Taiwan partnership forum', from: 'translated' },
  20200428: { text: 'Protective gear donated to Japan', from: 'translated' },
  20200711: { text: 'Taichung and Changhua industry visit', from: 'translated' },
  20200813: { text: 'Memorial for President Lee Teng-hui', from: 'translated' },
  20201003: { text: 'National health insurance forum', from: 'translated' },
  20201029: { text: 'Memorial for Elder Lee Hsi-chou', from: 'translated' },
  20201121: { text: 'TiSPACE visit', from: 'translated' },
  20201219: { text: 'Annual celebration dinner', from: 'translated' },
  20210105: { text: 'Clean cars polish Taiwan, Changhua launch', from: 'translated' },
  20210208: { text: 'Masks donated to Hokkaido', from: 'translated' },
  20210219: { text: 'Save the koalas, drink Australian wine', from: 'translated' },
  20210327: { text: 'Tainan culture tour', from: 'translated' },
  20210425: { text: 'National health insurance forum', from: 'translated' },
  20210613: { text: 'Sankei Shimbun vaccine thank you advert', from: 'translated' },
  20210625: { text: 'Masks donated to Japan', from: 'translated' },
  20220127: { text: 'Oximeters donated to Japan', from: 'translated' },
  20220820: { text: 'Memorial concert for Shinzo Abe', from: 'translated' },
  20221022: { text: 'Labor force forum', from: 'translated' },
  20221225: { text: 'Memorial concert for Tseng Sheng-kuang', from: 'translated' },
  20230408: { text: 'Labor force forum', from: 'translated' },
  20230701: { text: 'National security forum', from: 'translated' },
  20230801: { text: 'Lin Yi-min book launch', from: 'translated' },
  20230810: { text: 'Biomedical and drone industry visit', from: 'translated' },
  20230824: { text: 'Visit to Japan', from: 'translated' },
  20231028: { text: 'All-out defense forum', from: 'translated' },
  20240201: { text: 'Defend Taiwan warriors forum, scholars', from: 'translated' },
  20240413: { text: 'Taiwan Relations Act 45th anniversary forum', from: 'translated' },
  20240521: { text: 'Pompeo Never Give an Inch lecture', from: 'translated' },
  20240606: { text: 'Central Taiwan champions visit', from: 'translated' },
  20240712: { text: 'Taiwan Strait crisis tabletop exercise', from: 'translated' },
  20240907: { text: 'Energy and net zero forum', from: 'translated' },
  20241221: { text: 'Food safety forum', from: 'translated' },
  20250807: { text: 'Aerospace industry visit', from: 'translated' },
  20250816: { text: 'Left-Right Forum, first session', from: 'translated' },
  20250921: { text: 'Charlie Kirk vigil in Ximending', from: 'translated' },
  20250927: { text: 'Civil defense forum', from: 'translated' },
  20251211: { text: '7th anniversary annual meeting', from: 'translated' },
  20260117: { text: 'Left-Right Forum, third session', from: 'translated' },
  20260205: { text: 'Civil resilience forum', from: 'translated' },
  '20260411-2': { text: 'Civil defense joint exercise', from: 'translated' },
  20260411: { text: 'Shield of Democracy forum', from: 'translated' },
  20260418: { text: 'Robert Tsao lecture', from: 'translated' },
  20260502: { text: 'Digital platform anti-fraud forum', from: 'translated' },

  // --- events whose en.md title is a headline, not a name ---
  // "FRA Welcomed Former US Secretary of State Pompeo Visiting Taiwan"
  20220302: { text: 'Pompeo visits Taiwan', from: 'en.md (shortened)' },
  // "“Towards Permanent World Peace: The Shared Mission of the US and Taiwan”forum"
  20250106: { text: 'Towards permanent world peace forum', from: 'en.md (shortened)' },
  // "The FRA Holds “Love, Faith, Courage” Memorial for Charlie Kirk– Calls Echo
  //  Across Society to Defend Freedom and Faith"
  '20251018-2': { text: 'Charlie Kirk memorial', from: 'en.md (shortened)' },
  // "FRA Hosts Second “Left-Right Forum.”" — reworded so the three sessions of
  // 左右大論壇 read as one series.
  20251018: { text: 'Left-Right Forum, second session', from: 'en.md (reworded)' },

  // --- articles, all Chinese only ---
  20201110: { text: 'Do not cut off trade and allies', from: 'translated' },
  20201117: { text: 'Taiwan is not part of China', from: 'translated' },
  20201207: { text: 'Cabinet should explain itself', from: 'translated' },
  20201229: { text: 'US Congress backs office renaming', from: 'translated' },
  20210106: { text: 'US laws back Taiwan against China', from: 'translated' },
  20210114: { text: 'State Department lifts contact limits', from: 'translated' },
  20210121: { text: 'US policy unchanged', from: 'translated' },
  20210309: { text: 'Environmental Pharisees', from: 'translated' },
};

/** Read the YAML frontmatter of a Markdown file, or null when the file is missing. */
async function frontmatter(path) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
  const end = text.indexOf('\n---', 3);
  if (!text.startsWith('---') || end === -1) throw new Error(`no frontmatter in ${path}`);
  return yaml.load(text.slice(3, end));
}

/** Directory names under `dir`, sorted. */
async function ids(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

/**
 * Drop the organisation's name and the page's own year from an English title.
 * See the header for why.
 */
function stripRedundant(text, date) {
  return text
    .replace(/\bFormosa Republican Association\b/gi, ' ')
    .replace(/\bFRA\b/g, ' ')
    .replaceAll(date.slice(0, 4), ' ');
}

/** One row of the review table. */
async function collect(dir, yamlName, id) {
  const meta = yaml.load(await readFile(`${dir}/${id}/${yamlName}`, 'utf8'));
  const zh = await frontmatter(`${dir}/${id}/zh-tw.md`);
  const en = await frontmatter(`${dir}/${id}/en.md`);
  const override = ENGLISH_OVERRIDES[id];

  let source;
  let from;
  if (override) {
    source = override.text;
    from = override.from;
  } else if (en?.title) {
    source = en.title;
    from = 'en.md';
  } else {
    throw new Error(`${dir}/${id}: no en.md title and no entry in ENGLISH_OVERRIDES`);
  }

  // The table shows the real en.md title, even when a shorter form was used to
  // build the slug, so the owner can see what was set aside.
  const shown = en?.title && from !== 'translated' ? en.title : source;

  return {
    id,
    date: meta.date,
    chinese: zh?.title ?? '',
    source: shown,
    used: source,
    from,
    slug: slugify(stripRedundant(source, meta.date)),
  };
}

/** Newest first; same-day pages keep the directory order, which is their order. */
const newestFirst = (rows) =>
  [...rows].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));

const escapeCell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');

function table(rows) {
  const head = [
    '| Date | Chinese title | English source | From | Proposed slug |',
    '|---|---|---|---|---|',
  ];
  const body = rows.map(
    (r) =>
      `| ${r.date} | ${escapeCell(r.chinese)} | ${escapeCell(r.source)} | ${r.from} | \`${r.slug}\` |`,
  );
  return [...head, ...body].join('\n');
}

/** Slugs that repeat on the same date — none should survive dedupeSlugs(). */
function sameDayClashes(rows) {
  const seen = new Map();
  const clashes = [];
  for (const r of rows) {
    const key = `${r.date} ${r.slug}`;
    if (seen.has(key)) clashes.push(`${key} (${seen.get(key)} and ${r.id})`);
    else seen.set(key, r.id);
  }
  return clashes;
}

/** The same slug on different dates. Allowed — the date keeps the URLs apart. */
function repeatedSlugs(rows) {
  const byslug = new Map();
  for (const r of rows) {
    if (!byslug.has(r.slug)) byslug.set(r.slug, []);
    byslug.get(r.slug).push(r.date);
  }
  return [...byslug.entries()].filter(([, dates]) => dates.length > 1);
}

async function main() {
  const events = dedupeSlugs(
    await Promise.all((await ids(EVENTS_DIR)).map((id) => collect(EVENTS_DIR, 'event.yaml', id))),
  );
  const articles = dedupeSlugs(
    await Promise.all(
      (await ids(ARTICLES_DIR)).map((id) => collect(ARTICLES_DIR, 'article.yaml', id)),
    ),
  );

  const empty = [...events, ...articles].filter((r) => !r.slug);
  if (empty.length) {
    throw new Error(`empty slug for: ${empty.map((r) => r.id).join(', ')}`);
  }

  const counts = (rows) => ({
    total: rows.length,
    fromEn: rows.filter((r) => r.from.startsWith('en.md')).length,
    translated: rows.filter((r) => r.from === 'translated').length,
  });
  const e = counts(events);
  const a = counts(articles);

  const doc = `# Proposed URL slugs — please review

**Status:** waiting for the owner. Nothing here is in the content files yet.

Decision 22 gives every dated page a URL made of its date and an English slug,
the same slug in all three languages:

\`\`\`
/zh-tw/events/2025-12-11-7th-anniversary-annual-meeting/
/ja/events/2025-12-11-7th-anniversary-annual-meeting/
/en/events/2025-12-11-7th-anniversary-annual-meeting/
\`\`\`

This file proposes one slug for each of the ${e.total} events and ${a.total} articles.
**Please correct anything that reads wrongly.** After your reply the slugs are
written into the content files and frozen: they become the public URLs.

## How to read the table

| Column | What it is |
|---|---|
| Date | The page's date. It becomes the first half of the URL. |
| Chinese title | The title as it is on the page today. Unchanged. |
| English source | The English the slug was built from. |
| From | \`en.md\` — the page's own English title. \`translated\` — English written for this migration, because the page has no English title. \`en.md (shortened)\` / \`en.md (reworded)\` — the page has an English title, but it is a full headline, so a shorter form was used for the URL. |
| Proposed slug | What would go into the URL. |

## The rules the slugs follow

- Lower case, only \`a-z\`, \`0-9\` and \`-\`.
- At most 40 characters, cut at a word, never inside one.
- No leading "the", "a" or "an".
- The name 福和會 / FRA is left out. Every event is 福和會's, so it would be in
  all ${e.total} URLs and tell the reader nothing.
- A year is left out when it is the page's own year. The URL already starts
  with the full date.
- Two pages on the same day with the same slug: the second gets \`-2\`.

## Where the English came from

| | Events | Articles |
|---|---|---|
| From \`en.md\` | ${e.fromEn} | ${a.fromEn} |
| Translated here | ${e.translated} | ${a.translated} |
| **Total** | **${e.total}** | **${a.total}** |

## Events (${e.total})

${table(newestFirst(events))}

## Articles (${a.total})

${table(newestFirst(articles))}

## Slugs that repeat on a different date

These are fine: the date is part of the URL, so the two pages still have
different addresses. They are listed only so you can rename one if you would
rather they read differently.

${
  repeatedSlugs([...events, ...articles])
    .map(([slug, dates]) => `- \`${slug}\` — ${dates.sort().join(', ')}`)
    .join('\n') || '_None._'
}

## Clashes on the same date

${sameDayClashes([...events, ...articles]).map((c) => `- ${c}`).join('\n') || '_None._'}

---

_Written by \`scripts/generate-slugs.mjs\`. Re-running it rebuilds this file and
changes nothing else._
`;

  await writeFile(REVIEW, doc);
  console.log(
    `${REVIEW}: ${e.total} events (${e.fromEn} from en.md, ${e.translated} translated), ` +
      `${a.total} articles (${a.fromEn} from en.md, ${a.translated} translated)`,
  );
  const clashes = sameDayClashes([...events, ...articles]);
  console.log(clashes.length ? `same-day clashes: ${clashes.join('; ')}` : 'same-day clashes: none');
  for (const [slug, dates] of repeatedSlugs([...events, ...articles])) {
    console.log(`repeated on another date: ${slug} — ${dates.sort().join(', ')}`);
  }
}

await main();
