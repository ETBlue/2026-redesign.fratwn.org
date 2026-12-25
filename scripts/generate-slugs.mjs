// scripts/generate-slugs.mjs
//
// The slug of every dated page, in one table (decision 22, plan Task 4).
//
// Two modes:
//   node scripts/generate-slugs.mjs           rebuild docs/slug-review.md only
//   node scripts/generate-slugs.mjs --write   also write the slugs into the
//                                             content files and the two id
//                                             indexes
//
// The owner reviewed docs/slug-review.md on 2026-09-21 and approved every slug
// except four, which are held empty pending questions Q2 and Q3 in
// docs/open-questions.md. See HELD below.
//
// --write touches ONE LINE of each content file, the `slug:` line. It does not
// rewrite the file, so anything else in it — an article's `cta:` block, an
// event's `links:` — is returned byte for byte.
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
const EVENT_INDEX = 'src/lib/event-index.json';
const ARTICLE_INDEX = 'src/lib/article-index.json';

/**
 * The four pages that keep a date-only URL for now. Owner decision,
 * 2026-09-21: a guess must not be frozen into a public URL.
 *
 * The English is still listed here and still shown in the review table, so the
 * work is not lost — it is simply not used until the question is answered.
 * When an answer arrives: put the word in `slug:` in that page's content file,
 * run this script, then `npm run coverage`.
 */
const HELD = {
  // Empty since 2026-09-21: every dated page now has a slug. The table stays
  // because the situation recurs. When a new page arrives and its English is a
  // guess — a person's name, a word only 福和會 can confirm — put its id here
  // with the question. The page is then served at its date alone until the
  // answer comes, and no guess is frozen into a public URL.
  //
  // The two entries this held, Q2 and Q3, were answered on 2026-09-21 and are
  // recorded in docs/decisions.md as decision 26.
};

/**
 * The three people whose names are in a URL, answered by 福和會 on 2026-09-21
 * (question Q3, now closed).
 *
 * The table is here, and printed into docs/slug-review.md, because a URL can
 * only hold one form of a name. 曾聖光 has two: Sincyang Diway is his Amis
 * name and Jonathan Tseng is his English one. The owner chose the English one
 * for the URL, so the Amis name would otherwise be nowhere in this repository.
 */
const NAMES = [
  {
    id: '20201029',
    chinese: '李席舟',
    english: 'Robert Hsi-Chou Lee',
    note: '福和會’s own English pages call him "Elder Robert Lee", which is the form in the URL.',
  },
  {
    id: '20230801',
    chinese: '林逸民',
    english: 'Yi-Min Lin',
    note: 'The chairman of 福和會.',
  },
  {
    id: '20221225',
    chinese: '曾聖光',
    english: 'Jonathan Tseng',
    note: '**Sincyang Diway** in Amis. Both names are his. The owner chose the English one for the URL.',
  },
];

/**
 * Hand translations, keyed by directory id.
 *
 * `text` is the English the slug is built from. `from` says where it came
 * from, and goes straight into the review table:
 *   - "translated"          — no en.md; the meaning of the Chinese title,
 *                             written out in English.
 *   - "owner"               — 福和會 supplied the English themselves. The three
 *                             people's names, answered on 2026-09-21. See NAMES.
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
  20201029: { text: 'Memorial for Elder Robert Lee', from: 'owner' },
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
  20221225: { text: 'Memorial concert for Jonathan Tseng', from: 'owner' },
  20230408: { text: 'Labor force forum', from: 'translated' },
  20230701: { text: 'National security forum', from: 'translated' },
  20230801: { text: 'Yi-Min Lin book launch', from: 'owner' },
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
  20260912: { text: 'Anti-communism 2.0 forum', from: 'translated' },
  20261017: { text: 'Shooting practice and Hualien tour', from: 'translated' },

  // --- events whose en.md title is a headline, not a name ---
  // "FRA 2022 Youth National Security Forum". The old site's English title said
  // "Confluence" when the slug was reviewed and now says "Forum". The reviewed
  // slug stays, so the URL does not change.
  20220115: { text: 'Youth national security confluence', from: 'en.md (earlier title)' },
  // "FRA Strategic Energy Industry Tour" — reworded to match the other visits.
  20230413: { text: 'Energy strategy visit', from: 'en.md (reworded)' },
  // "Shield of Democracy, Taiwan–Japan–U.S. Trilateral Cooperation Mechanism
  //  Initiative : First Political‑Economic Simulation"
  20260808: { text: 'Shield of Democracy simulation', from: 'en.md (shortened)' },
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
  const proposed = slugify(stripRedundant(source, meta.date));

  return {
    id,
    date: meta.date,
    chinese: zh?.title ?? '',
    source: shown,
    from,
    held: HELD[id] ?? '',
    proposed,
    // A held page keeps a date-only URL, which is exactly what buildPath()
    // returns for an empty slug. No special case anywhere else.
    slug: HELD[id] ? '' : proposed,
  };
}

/**
 * Replace the `slug:` line of a YAML file, or add one after the date.
 *
 * Line surgery, not a YAML round-trip. Re-serialising would reformat and
 * reorder everything else in the file, and another agent is editing these
 * files at the same time.
 */
function setSlugLine(text, slug) {
  const line = `slug: ${JSON.stringify(slug)}`;
  const lines = text.split('\n');

  const at = lines.findIndex((l) => l.startsWith('slug:'));
  if (at !== -1) {
    if (lines[at] === line) return text;
    lines[at] = line;
    return lines.join('\n');
  }

  // No slug yet: put it beside the date, after dateEnd when there is one.
  let after = -1;
  lines.forEach((l, i) => {
    if (l.startsWith('date:') || l.startsWith('dateEnd:')) after = i;
  });
  if (after === -1) throw new Error('no date line to put the slug beside');
  lines.splice(after + 1, 0, line);
  return lines.join('\n');
}

/** Write the slug into one content file. Returns true when the file changed. */
async function writeSlug(path, slug) {
  const before = await readFile(path, 'utf8');
  const after = setSlugLine(before, slug);
  if (before === after) return false;
  await writeFile(path, after);
  return true;
}

/** The id -> {id, date, slug} list src/lib/legacy-map.ts imports. */
const indexJson = (rows) =>
  JSON.stringify(
    rows.map((r) => ({ id: r.id, date: r.date, slug: r.slug })).sort((a, b) => a.id.localeCompare(b.id)),
    null,
    2,
  ) + '\n';

/** Newest first; same-day pages keep the directory order, which is their order. */
const newestFirst = (rows) =>
  [...rows].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));

const escapeCell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');

function table(rows) {
  const head = ['| Date | Chinese title | English source | From | Slug |', '|---|---|---|---|---|'];
  const body = rows.map((r) => {
    const slug = r.held ? '**held** — date only' : `\`${r.slug}\``;
    return `| ${r.date} | ${escapeCell(r.chinese)} | ${escapeCell(r.source)} | ${r.from} | ${slug} |`;
  });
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
  const write = process.argv.includes('--write');

  const events = dedupeSlugs(
    await Promise.all((await ids(EVENTS_DIR)).map((id) => collect(EVENTS_DIR, 'event.yaml', id))),
  );
  const articles = dedupeSlugs(
    await Promise.all(
      (await ids(ARTICLES_DIR)).map((id) => collect(ARTICLES_DIR, 'article.yaml', id)),
    ),
  );
  const all = [...events, ...articles];

  // A row with no English at all is a mistake. A held row is empty on purpose,
  // so it is excluded here rather than weakening the check.
  const missing = all.filter((r) => !r.held && !r.slug);
  if (missing.length) throw new Error(`no slug for: ${missing.map((r) => r.id).join(', ')}`);

  const clashes = sameDayClashes(all.filter((r) => r.slug));
  if (clashes.length) throw new Error(`two pages share one URL: ${clashes.join('; ')}`);

  const counts = (rows) => ({
    total: rows.length,
    fromEn: rows.filter((r) => r.from.startsWith('en.md')).length,
    fromOwner: rows.filter((r) => r.from === 'owner').length,
    translated: rows.filter((r) => r.from === 'translated').length,
    held: rows.filter((r) => r.held).length,
  });
  const e = counts(events);
  const a = counts(articles);
  const held = all.filter((r) => r.held);

  const doc = `# URL slugs

**Status:** approved by the owner on 2026-09-21 and written into the content
files. ${
  held.length === 0
    ? `All ${e.total + a.total} have one.`
    : `${held.length === 1 ? 'One' : held.length} of the ${e.total + a.total} ${held.length === 1 ? 'is' : 'are'} held empty; see below.`
  }

Decision 22 gives every dated page a URL made of its date and an English slug,
the same slug in all three languages:

\`\`\`
/zh-tw/events/2025-12-11-7th-anniversary-annual-meeting/
/ja/events/2025-12-11-7th-anniversary-annual-meeting/
/en/events/2025-12-11-7th-anniversary-annual-meeting/
\`\`\`

These slugs are now **frozen**. They are the public URLs. Changing one after
launch needs a redirect, so changes should happen now, not later.

## Pages waiting on an answer

${
  held.length === 0
    ? `_None. Every one of the ${e.total + a.total} dated pages has a slug._

A page can be held again later: see HELD in \`scripts/generate-slugs.mjs\`. A
held page is served at its date alone, so a guess never reaches a public URL.`
    : `${held.length === 1 ? 'It keeps' : 'They keep'} a date-only URL, for example
\`/zh-tw/events/${held[0]?.date ?? ''}/\`. A guess about a person's name, or about
a word 福和會 chose, must not be frozen into a public address. The
${held.length === 1 ? 'question is' : 'questions are'} in
[\`open-questions.md\`](open-questions.md).

| Date | Chinese title | English that is waiting | Why it is held |
|---|---|---|---|
${held
  .map(
    (r) =>
      `| ${r.date} | ${escapeCell(r.chinese)} | \`${r.proposed}\` | ${escapeCell(r.held)} |`,
  )
  .join('\n')}

**What to do with an answer.** Put the word in \`slug:\` in that page's
\`event.yaml\`, run \`node scripts/generate-slugs.mjs --write\`, then
\`npm run coverage\`, and commit.`
}

## The three people's names, answered

福和會 gave these on 2026-09-21. Recorded as decision 26 in
[\`decisions.md\`](decisions.md).

| Chinese | English used in the URL | Slug | Note |
|---|---|---|---|
${NAMES.map((n) => {
  const row = all.find((r) => r.id === n.id);
  return `| ${n.chinese} | ${n.english} | \`${row.slug}\` | ${n.note} |`;
}).join('\n')}

A URL can hold only one form of a name, so the table is the record of the rest.

## How to read the tables

| Column | What it is |
|---|---|
| Date | The page's date. It is the first half of the URL. |
| Chinese title | The title as it is on the page. Unchanged. |
| English source | The English the slug was built from. |
| From | \`en.md\` - the page's own English title. \`owner\` - 福和會 gave us the English. \`translated\` - English written for this migration, because the page has no English title. \`en.md (shortened)\` / \`en.md (reworded)\` - the page has an English title, but it is a full headline, so a shorter form was used for the URL. |
| Slug | What is in the URL now. |

## The rules the slugs follow

- Lower case, only \`a-z\`, \`0-9\` and \`-\`.
- At most 40 characters, cut at a word, never inside one.
- No leading "the", "a" or "an".
- American spelling, following 福和會's own English titles: \`defense\`, \`labor\`.
- The name 福和會 / FRA is left out. Every event is 福和會's, so it would be in
  all ${e.total} URLs and tell the reader nothing.
- A year is left out when it is the page's own year. The URL already starts
  with the full date.
- Two pages on the same day with the same slug: the second gets \`-2\`. This
  has not been needed: no two pages on one day share a slug.

## Where the English came from

| | Events | Articles |
|---|---|---|
| From \`en.md\` | ${e.fromEn} | ${a.fromEn} |
| Given by 福和會 | ${e.fromOwner} | ${a.fromOwner} |
| Translated here | ${e.translated} | ${a.translated} |
| **Total** | **${e.total}** | **${a.total}** |
| of which held empty | ${e.held} | ${a.held} |

## Events (${e.total})

${table(newestFirst(events))}

## Articles (${a.total})

${table(newestFirst(articles))}

## Slugs that repeat on a different date

These are fine: the date is part of the URL, so the two pages still have
different addresses. They are listed only so you can rename one if you would
rather they read differently.

${
  repeatedSlugs(all.filter((r) => r.slug))
    .map(([slug, dates]) => `- \`${slug}\` - ${dates.sort().join(', ')}`)
    .join('\n') || '_None._'
}

---

_Written by \`scripts/generate-slugs.mjs\`. Run it with \`--write\` to put the
slugs back into the content files; run it without to rebuild this file alone._
`;

  await writeFile(REVIEW, doc);

  if (write) {
    let changed = 0;
    for (const r of events) {
      if (await writeSlug(`${EVENTS_DIR}/${r.id}/event.yaml`, r.slug)) changed++;
    }
    for (const r of articles) {
      if (await writeSlug(`${ARTICLES_DIR}/${r.id}/article.yaml`, r.slug)) changed++;
    }
    await writeFile(EVENT_INDEX, indexJson(events));
    await writeFile(ARTICLE_INDEX, indexJson(articles));
    console.log(`content files changed: ${changed}`);
    console.log(`indexes written: ${EVENT_INDEX}, ${ARTICLE_INDEX}`);
  }

  console.log(
    `${REVIEW}: ${e.total} events (${e.fromEn} from en.md, ${e.translated} translated), ` +
      `${a.total} articles (${a.fromEn} from en.md, ${a.translated} translated)`,
  );
  console.log(
    held.length
      ? `held empty: ${held.length} (${held.map((r) => r.id).join(', ')})`
      : 'held empty: none',
  );
  console.log('same-day clashes: none');
  for (const [slug, dates] of repeatedSlugs(all.filter((r) => r.slug))) {
    console.log(`repeated on another date: ${slug} - ${dates.sort().join(', ')}`);
  }
}

await main();
