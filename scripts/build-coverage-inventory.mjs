// scripts/build-coverage-inventory.mjs
//
// Answers one question, in a form a test can check: does the redesign serve
// every piece of content the old site serves?
//
// At launch the redesign replaces www.fratwn.org and the old files go away. So
// "served" means "served by this repository". Anything the redesign still links
// back to the old origin for becomes a dead link on launch day, which is why
// this file also counts those links.
//
// Two lists are built and diffed:
//
//   coverageInventory()  what the old site has, read from legacy/
//   builtInventory()     what this repository has, read from src/
//
// Both read files from disk. Neither needs a build: the content collections are
// plain YAML and Markdown, so nothing here imports the Astro runtime, and
// `npm test` runs without `npm run build` first.
//
// Since Task 11 this is a GATE, not a report. tests/coverage.test.ts fails when
// any legacy item has no match here, except for what KNOWN_LOSSES names. That
// list holds three entries, each with the reason it is there, and the test fails
// if it grows.
import { parseHTML } from 'linkedom';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { readBuildInfo } from '../integrations/build-info.mjs';
import yaml from 'js-yaml';

import { buildCorpus } from './migrate-legacy.mjs';
import {
  parseOpinions,
  homeOnlyCards,
  squash,
  tighten,
  SOURCES as OPINION_SOURCES,
} from './extract-opinions.mjs';
import { parseDailyNews, SOURCES as DAILY_NEWS_SOURCES } from './extract-daily-news.mjs';

export const REPORT_PATH = 'docs/coverage-report.md';

/** Report order. Also the set of kinds the diff knows about. */
export const KINDS = [
  'event',
  'translation',
  'opinion',
  'publication',
  'article',
  'page-prose',
  'day-index',
];

/**
 * What "covered" means, per kind. Printed in the report so a reader does not
 * have to open this file to know what a zero in the table is claiming.
 */
export const COVERAGE_RULES = {
  event: 'a directory `src/content/events/<slug>/` holding an `event.yaml`',
  translation:
    'a file `src/content/events/<slug>/<locale>.md`. One item per event per ' +
    'locale the OLD site wrote that event in — `zh-tw` for every event, plus ' +
    '`en` and `ja` where a translated archive page carries it. Counting these ' +
    'is what stops a lost translation reading as full coverage.',
  opinion: 'an entry with the same title in `src/content/opinions/<locale>.yaml`',
  publication: 'the PDF itself, in `src/assets/publications/`',
  article: 'a directory `src/content/articles/<YYYYMMDD>/` holding an `article.yaml`',
  'page-prose': 'a Markdown file `src/content/pages/<page>/<locale>.md`',
  'day-index':
    "the day's own content, in `src/content/daily-news/days/<YYYY>/<YYYYMMDD>.yaml`. " +
    'The index in `src/content/daily-news/archive.yaml` lists all 2,225 dates and nothing ' +
    'else, so a date there is not coverage on its own — the day file is.',
};

/**
 * The standalone prose pages, legacy file to content directory.
 *
 * Hand-kept, because there is nothing to walk: these pages have no repeating
 * block like `p.title` or `div.daily`, and the mapping from an old filename to
 * a new directory name is a decision, not a derivation.
 *
 * When a page is renamed, this table moves with it — otherwise the coverage
 * test reports a page that is merely renamed as a page that is missing. That
 * has happened once: Task 8 renamed `forum` to `left-or-right`, and the
 * LeftorRight.html row below moved with it.
 *
 * **`page` is the directory under `src/content/pages/`, not the URL.** The two
 * were the same string until decision 31 nested the 保守價值 URLs; the pages are
 * served at `conservative-values/left-or-right/` and
 * `conservative-values/daily-news/` now, and the directories did not move, so
 * this table did not either. Change a row when a content directory is renamed,
 * not when a URL moves.
 */
export const PAGE_SOURCES = [
  { source: 'legacy/About.html', locale: 'zh-tw', page: 'about', title: '關於本會' },
  { source: 'legacy/AboutJP.html', locale: 'ja', page: 'about', title: '本会について' },
  { source: 'legacy/AboutEN.html', locale: 'en', page: 'about', title: 'About' },
  { source: 'legacy/Conserve.html', locale: 'zh-tw', page: 'conservative-values', title: '保守價值' },
  { source: 'legacy/ConserveJP.html', locale: 'ja', page: 'conservative-values', title: '保守主義' },
  { source: 'legacy/ConserveEN.html', locale: 'en', page: 'conservative-values', title: 'Conservatism' },
  { source: 'legacy/DailyNews.html', locale: 'zh-tw', page: 'daily-news', title: '十分鐘知天下' },
  { source: 'legacy/LeftorRight.html', locale: 'zh-tw', page: 'left-or-right', title: '你是左派還是右派？大測驗' },
];

/**
 * Legacy pages that are deliberately not inventoried, and why.
 *
 * The three home pages carry no prose of their own: a hero image, the slogan
 * (now in `src/content/pages/conservative-values/`) and a teaser list of the
 * newest events, all of which the redesign builds from other content. There is
 * no page-prose file to point at, so an item here would be permanently missing
 * for no reason a reader could act on.
 */
export const NOT_CONTENT = {
  'legacy/index.html': 'home page — hero, slogan and newest events, all built from other content',
  'legacy/indexJP.html':
    'home page — same, in Japanese. Its two pieces that are on no 保守價值 page are counted as `opinion` items',
  'legacy/indexEN.html':
    'home page — same, in English. Its two pieces that are on no 保守價值 page are counted as `opinion` items',
  'legacy/fra.css': 'the old stylesheet, replaced wholesale',
  'legacy/frai.css': 'the old stylesheet of the translated event pages, replaced wholesale',
  // Until 2026-09-21 the 22 translated archive pages were listed here as "not
  // content", on the grounds that they only repeat events already counted. The
  // effect was that nothing counted them at all, and 21 of the 22 were not even
  // in the snapshot. The `translation` kind counts them now. See decision 27.
};

const exists = async (path) => {
  try {
    await readFile(path);
    return true;
  } catch {
    return false;
  }
};

/** Directory entries, or [] when the directory does not exist yet. */
async function listDir(path) {
  try {
    return await readdir(path, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

/**
 * An opinion card's identity.
 *
 * The cards have no id, no date on 59% of them, and no stable position that
 * survives an edit — the title is all there is. Titles do repeat inside one
 * locale (the same article relinked), so a repeat gets a `#2` suffix. Both
 * sides of the diff call this in list order, so the same title in the same
 * position gets the same id on both sides.
 */
export function opinionId(locale, title, seen) {
  const key = `${locale}::${title}`;
  const n = (seen.get(key) ?? 0) + 1;
  seen.set(key, n);
  return n === 1 ? `${locale}:${title}` : `${locale}:${title}#${n}`;
}

/** The publication buttons on the legacy About page, desktop tree. */
export function legacyPublications(html, tree = '#PC') {
  const { document } = parseHTML(html);
  const root = document.querySelector(tree);
  return [...root.querySelectorAll('a[href]')]
    .filter((a) => /\.pdf$/i.test(tighten(a.getAttribute('href'))))
    .map((a) => ({
      file: tighten(a.getAttribute('href')).replace(/^images\//i, ''),
      title: squash(a.textContent),
    }));
}

/**
 * One `2020news/Z*.html` statement page.
 *
 * These pages have no `p.title` and their `<title>` is the site-wide one, so
 * the headline is simply the first paragraph. The date is in the filename.
 */
export function legacyArticle(file, html) {
  const { document } = parseHTML(html);
  const first = [...document.querySelectorAll('p')].map((p) => squash(p.textContent)).find(Boolean);
  const id = file.match(/Z(\d{8})\.html$/)?.[1];
  if (!id) throw new Error(`${file}: not a Z<YYYYMMDD>.html statement page`);
  return { id, title: first ?? '' };
}

/**
 * Everything the old site serves, one item per piece of content.
 *
 * Each item is `{kind, id, title, source}`. `id` is what the diff matches on,
 * so it has to be computable from both the legacy files and the content
 * collections — see builtInventory() for the other half of each pair.
 */
export async function coverageInventory() {
  const items = [];

  // --- events -------------------------------------------------------------
  //
  // Read exactly the way scripts/migrate-legacy.mjs reads them, because what it
  // writes is what the redesign serves. parseEvents() merges the #PC and
  // #mobile copies of the same block; mergeCrossFileDuplicates() then merges
  // the handful of events cross-posted onto two category pages; assignSlugs()
  // gives each survivor the directory name it was migrated into.
  //
  // buildCorpus() reads every source, Chinese and translated, and matches each
  // translated write-up to its Chinese event exactly as the migration does. It
  // is called rather than repeated: a coverage report that counted the old site
  // by different rules than the migration writes it would read "nothing
  // missing" whatever the truth was, which is how 8 Chinese events and 24
  // translated write-ups stayed lost until 2026-09-21.
  const { bySlug } = await buildCorpus();
  for (const [slug, { prose, sources }] of bySlug) {
    items.push({ kind: 'event', id: slug, title: prose['zh-tw'].title, source: sources['zh-tw'] });
    // --- translations ------------------------------------------------------
    for (const [locale, p] of Object.entries(prose)) {
      items.push({
        kind: 'translation',
        id: `${slug}/${locale}`,
        title: p.title,
        source: sources[locale],
      });
    }
  }

  // --- opinions -----------------------------------------------------------
  const seenLegacy = new Map();
  for (const { locale, file } of OPINION_SOURCES) {
    for (const card of parseOpinions(await readFile(file, 'utf8'))) {
      items.push({
        kind: 'opinion',
        id: opinionId(locale, card.title, seenLegacy),
        title: card.title,
        source: file,
      });
    }
    // The pieces the old site shows on a home page only (HOME_ONLY in
    // scripts/extract-opinions.mjs). They are content of the old site too, so
    // they are counted here and must have a match like any other card.
    for (const card of await homeOnlyCards(locale)) {
      items.push({
        kind: 'opinion',
        id: opinionId(locale, card.title, seenLegacy),
        title: card.title,
        source: card.source,
      });
    }
  }

  // --- publications -------------------------------------------------------
  //
  // The desktop tree only, for the reason tests/publications.test.ts records:
  // the two trees drifted, and the mobile one is shorter and staler. Its extra
  // entry, FRAregulation2020.pdf, returns 403 at the origin and is superseded
  // by FRAregulation2024.pdf, which the desktop tree links. Counting the union
  // would put a document that no longer exists on the permanently-missing list.
  for (const p of legacyPublications(await readFile('legacy/About.html', 'utf8'))) {
    items.push({ kind: 'publication', id: p.file, title: p.title, source: 'legacy/About.html' });
  }

  // --- articles -----------------------------------------------------------
  const statements = (await listDir('legacy/2020news'))
    .filter((e) => e.isFile() && /^Z\d{8}\.html$/.test(e.name))
    .map((e) => `legacy/2020news/${e.name}`)
    .sort();
  for (const file of statements) {
    const { id, title } = legacyArticle(file, await readFile(file, 'utf8'));
    items.push({ kind: 'article', id, title, source: file });
  }

  // --- standalone prose pages ---------------------------------------------
  for (const { source, locale, page, title } of PAGE_SOURCES) {
    if (!(await exists(source))) throw new Error(`${source}: listed in PAGE_SOURCES but not on disk`);
    items.push({ kind: 'page-prose', id: `${page}/${locale}`, title, source });
  }

  // --- day pages ----------------------------------------------------------
  //
  // The dated links in the six DailyNews*.html index pages. One item per day,
  // whether or not legacy/daily/ has been fetched yet: the index is the list of
  // what the old site serves, and it is committed, so this count does not
  // change with the state of the crawl.
  for (const { file } of DAILY_NEWS_SOURCES) {
    for (const day of parseDailyNews(await readFile(file, 'utf8')).days) {
      items.push({ kind: 'day-index', id: day.date, title: day.date, source: file });
    }
  }

  return items;
}

/**
 * Everything this repository serves, in the same shape, with the same ids.
 *
 * Read straight from the content collections on disk. No `dist/`, no Astro
 * runtime — a coverage test that needed a build would be skipped in practice.
 */
export async function builtInventory() {
  const items = [];

  // --- events -------------------------------------------------------------
  for (const dir of await listDir('src/content/events')) {
    if (!dir.isDirectory()) continue;
    const yamlPath = `src/content/events/${dir.name}/event.yaml`;
    if (!(await exists(yamlPath))) continue;
    const prose = await readFile(`src/content/events/${dir.name}/zh-tw.md`, 'utf8').catch(() => '');
    items.push({
      kind: 'event',
      id: dir.name,
      title: squash(prose.match(/^title:\s*(.+)$/m)?.[1] ?? ''),
      source: yamlPath,
    });

    // --- translations ------------------------------------------------------
    for (const f of await listDir(`src/content/events/${dir.name}`)) {
      const locale = f.name.match(/^(zh-tw|ja|en)\.md$/)?.[1];
      if (!locale) continue;
      const path = `src/content/events/${dir.name}/${f.name}`;
      const text = await readFile(path, 'utf8');
      items.push({
        kind: 'translation',
        id: `${dir.name}/${locale}`,
        title: squash(text.match(/^title:\s*(.+)$/m)?.[1] ?? ''),
        source: path,
      });
    }
  }

  // --- opinions -----------------------------------------------------------
  const seenBuilt = new Map();
  for (const { locale } of OPINION_SOURCES) {
    const path = `src/content/opinions/${locale}.yaml`;
    const list = yaml.load(await readFile(path, 'utf8'))?.items ?? [];
    for (const card of list) {
      items.push({
        kind: 'opinion',
        id: opinionId(locale, card.title, seenBuilt),
        title: card.title,
        source: path,
      });
    }
  }

  // --- publications -------------------------------------------------------
  //
  // The file itself, not the entry in src/lib/publications.ts. That list is
  // sixteen strings today and every one of them resolves at the old origin, so
  // checking the list would report full coverage of documents this repository
  // does not have.
  for (const f of await listDir('src/assets/publications')) {
    if (f.isFile() && /\.pdf$/i.test(f.name)) {
      items.push({
        kind: 'publication',
        id: f.name,
        title: f.name,
        source: `src/assets/publications/${f.name}`,
      });
    }
  }

  // --- articles -----------------------------------------------------------
  for (const dir of await listDir('src/content/articles')) {
    if (!dir.isDirectory()) continue;
    const yamlPath = `src/content/articles/${dir.name}/article.yaml`;
    if (!(await exists(yamlPath))) continue;
    const prose = await readFile(`src/content/articles/${dir.name}/zh-tw.md`, 'utf8').catch(() => '');
    items.push({
      kind: 'article',
      id: dir.name,
      title: squash(prose.match(/^title:\s*(.+)$/m)?.[1] ?? ''),
      source: yamlPath,
    });
  }

  // --- standalone prose pages ---------------------------------------------
  for (const dir of await listDir('src/content/pages')) {
    if (!dir.isDirectory()) continue;
    for (const f of await listDir(`src/content/pages/${dir.name}`)) {
      const locale = f.name.match(/^(zh-tw|ja|en)\.md$/)?.[1];
      if (!locale) continue;
      const path = `src/content/pages/${dir.name}/${f.name}`;
      const prose = await readFile(path, 'utf8');
      items.push({
        kind: 'page-prose',
        id: `${dir.name}/${locale}`,
        title: squash(prose.match(/^title:\s*(.+)$/m)?.[1] ?? ''),
        source: path,
      });
    }
  }

  // --- day pages ----------------------------------------------------------
  for (const year of await listDir('src/content/daily-news/days')) {
    if (!year.isDirectory()) continue;
    for (const f of await listDir(`src/content/daily-news/days/${year.name}`)) {
      const stamp = f.name.match(/^(\d{4})(\d{2})(\d{2})\.yaml$/);
      if (!stamp) continue;
      const date = `${stamp[1]}-${stamp[2]}-${stamp[3]}`;
      items.push({
        kind: 'day-index',
        id: date,
        title: date,
        source: `src/content/daily-news/days/${year.name}/${f.name}`,
      });
    }
  }

  return items;
}

/**
 * Per kind: how many items the old site has, how many the redesign covers, and
 * the ids of the ones it does not.
 *
 * Matching is by id alone. Titles are carried for the report, not compared: a
 * migrated title is allowed to differ from the legacy one (whitespace is
 * squashed, a few were corrected by hand), and a title diff is a different
 * check from a coverage check.
 */
export function diff(legacy, built) {
  const byKind = {};
  for (const kind of KINDS) {
    const legacyItems = legacy.filter((i) => i.kind === kind);
    const builtIds = new Set(built.filter((i) => i.kind === kind).map((i) => i.id));
    const missing = legacyItems.filter((i) => !builtIds.has(i.id));
    // Items the redesign has that the old site does not. Not a fault — new
    // content is allowed — but a sudden jump usually means an id rule changed.
    const legacyIds = new Set(legacyItems.map((i) => i.id));
    const extra = [...builtIds].filter((id) => !legacyIds.has(id)).sort();
    byKind[kind] = {
      legacy: legacyItems.length,
      covered: legacyItems.length - missing.length,
      missing: missing.map((i) => ({ id: i.id, title: i.title, source: i.source })),
      extra,
    };
  }
  return byKind;
}

/**
 * The items allowed to be missing, and nothing else may be.
 *
 * There are three, and they are there for different reasons:
 *
 *   day-index 2025-10-29  the old site no longer serves it either
 *   opinion   the 十分鐘知天下 card  it is a navigation link, not content, and
 *                                    the section's own tab carries it
 *   opinion   the second "Pelosi" card  the English page had the same card
 *                                    twice; the list keeps the first one
 *
 * Neither is content this repository dropped. Anything that is belongs in
 * neither list: it belongs back in the build.
 *
 * Keyed by kind, then by id, with the reason. The reason is written here rather
 * than in a document because this is what the test reads: an id may be exempt
 * only if someone wrote down why.
 *
 * tests/coverage.test.ts pins the exact contents of this object, so adding an
 * entry fails the suite until a person changes the test too. That is the point.
 * A growing exception list is how a coverage gate stops meaning anything.
 */
export const KNOWN_LOSSES = {
  'day-index': {
    '2025-10-29':
      'https://www.fratwn.org/20251029.html answers HTTP 200 with a 140-byte stub: ' +
      'the page furniture and no news at all. The date is listed on the old index, ' +
      'but the old site serves no edition for it. Found by scripts/fetch-daily-news.mjs ' +
      'and recorded in docs/daily-news-fetch-report.md.',
  },
  // The one exception of a different sort. The content is not lost — it is
  // reached from every page of the section instead of from one card in a list.
  // Dropped by scripts/extract-opinions.mjs, not by hand; see isSectionNavCard
  // there.
  opinion: {
    'zh-tw:福和會「十分鐘知天下」每日國際新聞集錦':
      'A navigation link, not an opinion: the first card of legacy/Conserve.html points ' +
      'at DailyNews.html, which is another page of this site. 十分鐘知天下 is a tab of the ' +
      '保守價值 strip now (VALUES_TAB_LABEL.dailyNews in src/lib/values-tabs.ts), so every ' +
      'page of the section links it, and the list holds published articles only. The page ' +
      'itself is fully covered — all 2,224 of its day pages are day-index items here. ' +
      'Owner decision 30, 2026-09-23.',
    // The old English page shows this card twice in a row, with the same link.
    // The first copy is written; this second copy is not. Dropped by
    // dropRepeatedLinks() in scripts/extract-opinions.mjs, not by hand.
    'en:Pelosi has succeeded in highlighting Taiwan#2':
      'A repeated card, not a second article: legacy/ConserveEN.html has this card twice, ' +
      'next to each other, with the same link ' +
      '(https://taipeitimes.com/News/editorials/archives/2022/08/03/2003782874). The ' +
      'duplicate comes from the old site. The first copy is in src/content/opinions/en.yaml, ' +
      'so the article is still listed once.',
  },
};

/** Is this missing id one the old site lost too? */
export const isKnownLoss = (kind, id) => id in (KNOWN_LOSSES[kind] ?? {});

/**
 * Every missing item that is NOT a known loss — the list that has to be empty.
 *
 * Returned as flat `{kind, id, title}` rows so a failing test names the kind as
 * well as the id.
 */
export function unexplainedMissing(byKind) {
  return KINDS.flatMap((kind) =>
    byKind[kind].missing
      .filter((m) => !isKnownLoss(kind, m.id))
      .map((m) => ({ kind, id: m.id, title: m.title })),
  );
}

/**
 * A known loss that is no longer missing, i.e. an exemption nothing needs.
 *
 * A stale exemption is worse than none: it would keep excusing an id that has
 * since been covered, and would go on excusing it if the coverage were lost
 * again. The test fails on a non-empty list here.
 */
export function staleLosses(byKind) {
  const rows = [];
  for (const [kind, ids] of Object.entries(KNOWN_LOSSES)) {
    const missing = new Set((byKind[kind]?.missing ?? []).map((m) => m.id));
    for (const id of Object.keys(ids)) if (!missing.has(id)) rows.push({ kind, id });
  }
  return rows;
}

/**
 * An old-origin URL that no page reads, with the reason it may stay.
 *
 * Only one is allowed, and it is not a link: ARCHIVE_BASE tells
 * scripts/prepare-images.mjs where to fetch a full-size original from. Nothing
 * in the build imports it any more (decision 23), so no page can break when the
 * bucket goes away. Everything else found in src/content/ or src/lib/ is
 * counted, and the count has to stay at zero.
 */
export const NOT_A_LINK = {
  'src/lib/site-config.mjs':
    'ARCHIVE_BASE — where `scripts/prepare-images.mjs` fetches the full-size originals from. ' +
    'No page imports it, so it renders no link. It goes when the bucket does.',
};

/**
 * Every link to the old origin still written anywhere under `src/`.
 *
 * These are what decides launch readiness: the old site is replaced on the same
 * domain, so each one becomes a dead link the day the DNS changes. The count
 * has to be zero.
 *
 * The scan covers the whole of `src/` — content, library code, components,
 * pages, layouts and styles. It used to cover only `src/content` and `src/lib`,
 * which left an old-origin URL hard-coded in a component invisible to it.
 *
 * Each result carries `counted: false` when NOT_A_LINK exempts the file. The
 * URL is still found and still printed — it is just not a link.
 */
export async function oldOriginLinks(roots = ['src']) {
  const found = [];

  async function walk(dir) {
    for (const e of (await listDir(dir)).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = `${dir}/${e.name}`;
      if (e.isDirectory()) await walk(path);
      else if (/\.(yaml|yml|md|ts|mjs|json|astro|css)$/.test(e.name)) {
        const count = countOldOrigin(await readFile(path, 'utf8'));
        if (count) found.push({ path, count, counted: !(path in NOT_A_LINK) });
      }
    }
  }

  for (const root of roots) await walk(root);
  return found.sort((a, b) => a.path.localeCompare(b.path));
}

/** The links that would die on launch day — the ones NOT_A_LINK does not exempt. */
export const countedLinks = (links) => links.filter((l) => l.counted);

/**
 * How many times a piece of text names the old origin.
 *
 * The host alone, with no scheme: a link written `//www.fratwn.org/x` or
 * `www.fratwn.org/x` dies on launch day exactly like `https://www.fratwn.org/x`.
 * `2026-redesign.fratwn.org`, the base path this site is built under, does not
 * match — the pattern requires the `www.` label at a host boundary.
 */
export const countOldOrigin = (text) =>
  (text.match(/(^|[^a-zA-Z0-9.-])www\.fratwn\.org/g) ?? []).length;

/** The host of the old site. At launch it becomes the host of this site too. */
export const OLD_HOST = 'www.fratwn.org';

/**
 * A source of a `_redirects` rule as a pattern: `:name` stands for one path
 * part, `*` for anything.
 */
const ruleSource = (source) => new RegExp(
  `^${source.split(/(:[A-Za-z]\w*|\*)/).map((part, i) =>
    i % 2 === 0 ? part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : part === '*' ? '.*' : '[^/]+').join('')}$`,
);

/** The old addresses a `_redirects` file answers, as patterns. */
export const redirectSources = (text) => text.split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => ruleSource(line.split(/\s+/)[0]));

/**
 * How many times a piece of BUILT text names the old site, for a build whose
 * own host is the old host (the launch build, `SITE_URL=https://www.fratwn.org`).
 *
 * On that build every page names the host on purpose: the canonical link, the
 * share tags, `hreflang`, the sitemap. So an address on the host is fine, but
 * only when it is an address of the NEW site:
 *
 *   - the site root, or the host alone with no path;
 *   - a folder address that ends with `/` and has an `index.html` in the build;
 *   - a file of the build that is not an HTML file, such as a picture, a PDF
 *     or the sitemap.
 *
 * Everything else on the host is counted, as before:
 *
 *   - an address with no file in the build, such as `/images/x.jpg`;
 *   - an old address, even when it still works. An address that ends with
 *     `.html` is an old one: a new page is always a folder. An address that a
 *     `_redirects` rule answers is an old one. So is an address in `oldPaths`.
 *     These work after launch through a stub or a redirect, but content must
 *     link to the new address.
 *
 * `own` describes the build:
 *   prefix     the base path, `''` at the root of the domain
 *   isFile     (path) => true when that path, with no base, is a file
 *   redirects  patterns from redirectSources(), base path included
 *   oldPaths   old addresses with no base and no slash at the start
 *
 * With `own` undefined this is countOldOrigin(): every mention counts.
 */
export function countOldSite(text, own) {
  if (!own) return countOldOrigin(text);
  const { prefix = '', isFile, redirects = [], oldPaths = new Set() } = own;
  let count = 0;
  // The host, then whatever follows up to the end of the address.
  for (const m of text.matchAll(/(?:^|[^a-zA-Z0-9.-])www\.fratwn\.org([^\s"'<>()`\\]*)/g)) {
    const rest = m[1];
    // The host alone, also at the end of a sentence: the site root.
    if (/^[.,;!?]*$/.test(rest)) continue;
    // A port, or any other text glued to the host, is not this site.
    if (!/^[/?#]/.test(rest)) { count += 1; continue; }
    const raw = rest.split(/[?#]/)[0];
    let path;
    try { path = decodeURIComponent(raw); } catch { count += 1; continue; }
    if (path === '' || path === '/' || path === prefix || path === `${prefix}/`) continue;
    const inner = path.startsWith(`${prefix}/`) ? path.slice(prefix.length + 1) : undefined;
    const fine = inner !== undefined
      && !inner.split('/').includes('..')
      && !/\.html?$/i.test(inner)
      && !oldPaths.has(inner)
      && !redirects.some((rule) => rule.test(path))
      && isFile(inner.endsWith('/') ? `${inner}index.html` : inner);
    if (!fine) count += 1;
  }
  return count;
}

/**
 * The description of a built folder that countOldSite() needs, or `undefined`
 * when the build's own host is not the old host. Then every mention counts.
 */
export function ownSite(root = 'dist', info = readBuildInfo(root), oldPaths = new Set()) {
  if (new URL(info.site).host !== OLD_HOST) return undefined;
  const known = new Map();
  const isFile = (path) => {
    if (!known.has(path)) {
      let ok = false;
      try { ok = statSync(`${root}/${path}`).isFile(); } catch { ok = false; }
      known.set(path, ok);
    }
    return known.get(path);
  };
  const rules = `${root}/_redirects`;
  return {
    prefix: info.base === '/' ? '' : info.base,
    isFile,
    redirects: existsSync(rules) ? redirectSources(readFileSync(rules, 'utf8')) : [],
    oldPaths,
  };
}

/** Text files in `dist/` worth scanning. An image cannot hold a link. */
const BUILT_TEXT = /\.(html|xml|txt|css|js|mjs|json|svg)$/;

/**
 * Every file in the BUILT site that still names the old origin.
 *
 * This is the proof the source scan above cannot give. `oldOriginLinks()` reads
 * what a person wrote; this reads what a visitor is served. A URL that reached
 * a page through a helper, a layout or a Markdown import shows up here and
 * nowhere else.
 *
 * `own` is the answer of ownSite(). On every build but the launch build it is
 * `undefined`, and every mention of the old host counts. On the launch build
 * the addresses of the new site do not count: see countOldSite().
 *
 * Returns `undefined` when `dist/` is not there, so a caller can tell "not
 * built" apart from "built and clean". Nothing is written into `dist/` by this
 * function; it only reads.
 */
export async function builtOutputLinks(root = 'dist', own = undefined) {
  // listDir() answers [] both for "not there" and for "there and empty", and
  // an empty dist/ is not a built site either, so one check covers both.
  if ((await listDir(root)).length === 0) return undefined;
  const found = [];
  let files = 0;

  async function walk(dir) {
    for (const e of (await listDir(dir)).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = `${dir}/${e.name}`;
      if (e.isDirectory()) await walk(path);
      else if (BUILT_TEXT.test(e.name)) {
        files += 1;
        const count = countOldSite(await readFile(path, 'utf8'), own);
        if (count) found.push({ path, count });
      }
    }
  }

  await walk(root);
  return { files, found };
}

/** Legacy HTML files that no inventory item names as its source. */
export function unclaimedLegacyFiles(legacy, files, alsoRead = new Set()) {
  const claimed = new Set(legacy.map((i) => i.source));
  return files
    .filter((f) => !claimed.has(f) && !alsoRead.has(f) && !(f in NOT_CONTENT))
    .sort();
}

/**
 * The legacy HTML this inventory is allowed to read.
 *
 * legacy/daily/ is excluded on purpose. Those files are the fetched day pages
 * from Task 5 — 2,225 of them, one per `day-index` item, already counted from
 * the index pages. Walking them here would list every one as an unclaimed file
 * and bury the report.
 */
export async function legacyHtmlFiles() {
  const top = (await listDir('legacy'))
    .filter((e) => e.isFile() && /\.(html|css)$/.test(e.name))
    .map((e) => `legacy/${e.name}`);
  const news = (await listDir('legacy/2020news'))
    .filter((e) => e.isFile() && e.name.endsWith('.html'))
    .map((e) => `legacy/2020news/${e.name}`);
  return [...top, ...news].sort();
}

/** How many missing ids each kind prints before the list is cut short. */
export const MISSING_SHOWN = 20;

export function renderReport({ byKind, links, unclaimed }) {
  const total = (field) => KINDS.reduce((n, k) => n + (field === 'missing' ? byKind[k].missing.length : byKind[k][field]), 0);

  const lines = [
    '# Content coverage report',
    '',
    'Generated by `scripts/build-coverage-inventory.mjs`. Do not edit by hand.',
    'Rebuild it with `npm run coverage`.',
    '',
    'At launch the redesign replaces the old site on the same domain and the old',
    'files go away. So a piece of content counts as covered only when **this**',
    'repository serves it. A link back to `www.fratwn.org` is not coverage; it is a',
    'link that dies on launch day.',
    '',
    '## Counts',
    '',
    '| Kind | On the old site | In the redesign | Missing |',
    '|---|---:|---:|---:|',
    ...KINDS.map(
      (k) =>
        `| \`${k}\` | ${byKind[k].legacy} | ${byKind[k].covered} | ${byKind[k].missing.length} |`,
    ),
    `| **Total** | **${total('legacy')}** | **${total('covered')}** | **${total('missing')}** |`,
    '',
    '## What "covered" means, per kind',
    '',
    ...KINDS.map((k) => `- \`${k}\` — ${COVERAGE_RULES[k]}`),
    '',
    '## Missing items',
    '',
  ];

  const unexplained = unexplainedMissing(byKind);
  if (unexplained.length === 0) {
    lines.push(
      '_None. Every item on the old site has a match in this repository, apart',
      'from the known losses below._',
      '',
    );
  } else {
    for (const kind of KINDS) {
      const rows = unexplained.filter((m) => m.kind === kind);
      if (rows.length === 0) continue;
      lines.push(`### \`${kind}\` — ${rows.length} missing`, '');
      for (const m of rows.slice(0, MISSING_SHOWN)) {
        lines.push(`- \`${m.id}\`${m.title && m.title !== m.id ? ` — ${m.title}` : ''}`);
      }
      if (rows.length > MISSING_SHOWN) {
        lines.push(`- …and ${rows.length - MISSING_SHOWN} more.`);
      }
      lines.push('');
    }
  }

  lines.push(
    '## Known losses — what the old site no longer serves either',
    '',
    'These are the only items allowed to be missing. Each one is named in',
    '`KNOWN_LOSSES` in `scripts/build-coverage-inventory.mjs` with its reason, and',
    '`tests/coverage.test.ts` fails if the list grows or if an entry stops being',
    'needed.',
    '',
  );
  for (const kind of Object.keys(KNOWN_LOSSES)) {
    for (const [id, why] of Object.entries(KNOWN_LOSSES[kind])) {
      lines.push(`- \`${kind}\` \`${id}\` — ${why}`);
    }
  }
  lines.push('');

  const extras = KINDS.filter((k) => byKind[k].extra.length > 0);
  if (extras.length) {
    lines.push(
      '## In the redesign but not on the old site',
      '',
      'Not a fault — new content is allowed. A sudden jump here usually means an id',
      'rule changed rather than that content appeared.',
      '',
    );
    for (const kind of extras) {
      lines.push(`- \`${kind}\`: ${byKind[kind].extra.length} — ${byKind[kind].extra.slice(0, MISSING_SHOWN).map((id) => `\`${id}\``).join(', ')}`);
    }
    lines.push('');
  }

  lines.push(
    '## Links that still point at www.fratwn.org',
    '',
    'Two separate checks, and both have to read zero.',
    '',
    '**The source.** Every file under `src/` — content, library code, components,',
    'pages, layouts and styles.',
    '',
  );
  const counted = countedLinks(links);
  if (counted.length === 0) {
    lines.push('_None. Nothing in `src/` links the old origin._', '');
  } else {
    lines.push('| File | Links |', '|---|---:|');
    for (const l of counted) lines.push(`| \`${l.path}\` | ${l.count} |`);
    lines.push(`| **Total** | **${counted.reduce((n, l) => n + l.count, 0)}** |`, '');
  }

  lines.push(
    '**The built site.** `tests/coverage.test.ts` reads every HTML, XML, CSS, JS,',
    'JSON, SVG and text file in `dist/` after `npm run build` and fails if any of',
    'them names `www.fratwn.org`. The source check reads what a person wrote; this',
    'one reads what a visitor is served, so a URL that reached a page through a',
    'helper or a layout is caught as well.',
    '',
    'The number is not printed here on purpose. It is measured against `dist/`,',
    'which is not in the repository, so a report carrying it would change',
    'depending on whether the site had been built.',
    '',
  );

  const exempt = links.filter((l) => !l.counted);
  if (exempt.length) {
    lines.push(
      'The old origin is also written in these files, but not as a link. They are',
      'read by the one-shot scripts, never by the build, so no page can break when',
      'the old site goes away.',
      '',
    );
    for (const l of exempt) lines.push(`- \`${l.path}\` — ${NOT_A_LINK[l.path]}`);
    lines.push('');
  }

  lines.push('## Legacy files no inventory item claims', '');
  if (unclaimed.length === 0) {
    lines.push('_None._', '');
  } else {
    for (const f of unclaimed) lines.push(`- \`${f}\``);
    lines.push('');
  }

  lines.push('## Legacy files left out of the inventory, and why', '');
  for (const [f, why] of Object.entries(NOT_CONTENT)) lines.push(`- \`${f}\` — ${why}`);
  lines.push('');

  return lines.join('\n');
}

/** Everything the report and the test need, built once. */
export async function buildCoverage() {
  const legacy = await coverageInventory();
  const built = await builtInventory();
  const byKind = diff(legacy, built);
  const links = await oldOriginLinks();
  // `alsoRead` covers the files the event walk reads whose every event another
  // file already carries — International2025.html and its two translations. No
  // item names them, but nothing on them is missing either.
  const { filesUsed } = await buildCorpus();
  const unclaimed = unclaimedLegacyFiles(legacy, await legacyHtmlFiles(), filesUsed);
  return { legacy, built, byKind, links, unclaimed, report: renderReport({ byKind, links, unclaimed }) };
}

export async function main() {
  const { byKind, links, report } = await buildCoverage();
  await writeFile(REPORT_PATH, report);

  for (const kind of KINDS) {
    const k = byKind[kind];
    console.log(`${kind}: ${k.covered}/${k.legacy} covered, ${k.missing.length} missing`);
  }
  const counted = countedLinks(links);
  console.log(`old-origin links: ${counted.reduce((n, l) => n + l.count, 0)} in ${counted.length} files`);
  console.log(`wrote ${REPORT_PATH}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
