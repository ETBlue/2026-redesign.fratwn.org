// src/lib/publications.ts
// The 出版品 shown on the About page: the organisation's charter, its magazine
// issues, and the booklet published for each of its forums.
//
// On the legacy About page these are not a list at all — they are a row of
// buttons in the header, under the slogan, and they appear on that page only.
// The extract the new About page was migrated from had every href stripped, so
// the list arrived as sixteen dead labels and was dropped; this restores it.
//
// Sixteen hand-kept entries, deliberately not a content collection: there is no
// per-locale prose to fall back to — the legacy EN and JP About pages show no
// publications at all, and the documents are Chinese — no schema worth writing
// for two string fields, and nothing to re-extract, since the legacy snapshot is
// frozen. tests/publications.test.ts diffs this list against legacy/About.html
// so a hand edit that mistypes a filename fails rather than 404s.

/**
 * Every PDF in src/assets/publications/, as a built URL.
 *
 * `?url` keeps the 76 MB out of the JavaScript: Vite copies each file to the
 * output and hands back its path. `eager` is safe for the same reason — the
 * value is a string, not the file.
 *
 * Why src/assets/ and not public/: a file in public/ is served at the domain
 * root with no prefix, and this site is served from a subdirectory
 * (`base` in astro.config.mjs). A public/ PDF would 404 on the deployed site.
 * An asset imported from src/ gets the base prefix.
 *
 * scripts/fetch-publications.mjs fills the directory.
 */
const files = import.meta.glob<string>('../assets/publications/*.pdf', {
  eager: true,
  query: '?url',
  import: 'default',
});

export interface Publication {
  /** Filename under src/assets/publications/. */
  file: string;
  /** The button's label on the legacy page. Chinese in every locale. */
  title: string;
}

/**
 * In the legacy desktop tree's order, which is chronological.
 *
 * Taken from `#PC`, not `#mobile`. The old site kept the two trees in sync by
 * hand and they drifted — the mobile tree stops at 2021 with ten entries, and
 * two of those ten disagree with the desktop tree outright:
 *
 * - mobile links `FRAregulation2020.pdf`, which **403s** on the live site; the
 *   desktop tree's `FRAregulation2024.pdf` is a newer charter and returns 200.
 *   That is what closes the `FRAregulation2020.pdf` open question — the file is
 *   not lost, it is superseded.
 * - mobile links `20210425manual.pdf` where desktop links `20210425.pdf`. Both
 *   resolve; desktop's is the one kept, for consistency with the rest.
 *
 * All sixteen were checked against the live site and return 200.
 */
export const PUBLICATIONS: Publication[] = [
  { file: 'FRAregulation2024.pdf', title: '福和會章程' },
  { file: 'EnterpSpirit.pdf', title: '企業精神治國' },
  { file: '20190317.pdf', title: '2019財經座談' },
  { file: 'P_OctoberE.pdf', title: '會刊創刊號' },
  { file: '20191214manual.pdf', title: '2019國際論壇' },
  { file: '20201003F.pdf', title: '2020健保論壇' },
  { file: 'M_special2020.pdf', title: '2020年10月號' },
  { file: 'MAG2020Nov.pdf', title: '2020年11月號' },
  { file: '20201219.pdf', title: '2020年會特刊' },
  { file: '20210425.pdf', title: '2021健保論壇' },
  { file: '20221022.pdf', title: '2022勞動力論壇' },
  { file: '20230408.pdf', title: '2023勞動力論壇' },
  { file: '20230701.pdf', title: '2023國安論壇' },
  { file: '20231028.pdf', title: '全民國防論壇' },
  { file: '20240413.pdf', title: '台灣關係法45周年' },
  { file: '20240907.pdf', title: '2024能源零碳論壇' },
];

/**
 * Where a publication actually lives: in this repository, served by this site.
 *
 * It used to be `<old origin>/images/${file}` (decision 17). Decision 18
 * reverses that — the old origin is shut down at launch, so every one of those
 * links would die. The files are copied in and this returns the built URL,
 * base prefix included.
 *
 * A missing file throws at build time rather than 404ing in production, the
 * same contract loadImage() gives event photos.
 */
export const publicationUrl = (file: string): string => {
  const url = files[`../assets/publications/${file}`];
  if (!url) {
    throw new Error(
      `Publication "${file}" is listed in PUBLICATIONS but is not present in ` +
        `src/assets/publications/. Run \`npm run publications\`, or correct the ` +
        `filename in src/lib/publications.ts.`,
    );
  }
  return url;
};

// ---------------------------------------------------------------------------
// What each publication is. PUBLICATIONS above stays the earlier page's list
// of file and title; the page groups and describes the items with the table
// below. Nothing here is a new fact:
//
//   kind   from the document's own first page (會刊 is printed on the four
//          newsletter issues; 座談文集, 論壇 and 大會議程 on the forum papers),
//   year   from the file name (20190317.pdf) or the date printed on the cover,
//   pages  and bytes from the PDF itself (src/lib/publication-meta.json, made
//          by scripts/make-publication-covers.mjs).
import type { Locale } from './locale';
import pubMeta from './publication-meta.json';

export const PUBLICATION_KINDS = ['basic', 'magazine', 'forum'] as const;
export type PublicationKind = (typeof PUBLICATION_KINDS)[number];

export const PUBLICATION_KIND_LABEL: Record<PublicationKind, Record<Locale, string>> = {
  basic: { 'zh-tw': '章程與觀點', ja: '定款・見解', en: 'Charter and position paper' },
  magazine: { 'zh-tw': '會刊', ja: '会報', en: 'Newsletter' },
  forum: { 'zh-tw': '論壇文集與手冊', ja: 'フォーラム資料', en: 'Forum papers and programmes' },
};

/** kind and year of each listed file. A year is left out where the document prints none. */
export const PUBLICATION_DETAILS: Record<string, { kind: PublicationKind; year?: number }> = {
  'FRAregulation2024.pdf': { kind: 'basic', year: 2024 },
  'EnterpSpirit.pdf': { kind: 'basic' },
  'P_OctoberE.pdf': { kind: 'magazine', year: 2019 },
  'M_special2020.pdf': { kind: 'magazine', year: 2020 },
  'MAG2020Nov.pdf': { kind: 'magazine', year: 2020 },
  '20201219.pdf': { kind: 'magazine', year: 2020 },
  '20190317.pdf': { kind: 'forum', year: 2019 },
  '20191214manual.pdf': { kind: 'forum', year: 2019 },
  '20201003F.pdf': { kind: 'forum', year: 2020 },
  '20210425.pdf': { kind: 'forum', year: 2021 },
  '20221022.pdf': { kind: 'forum', year: 2022 },
  '20230408.pdf': { kind: 'forum', year: 2023 },
  '20230701.pdf': { kind: 'forum', year: 2023 },
  '20231028.pdf': { kind: 'forum', year: 2023 },
  '20240413.pdf': { kind: 'forum', year: 2024 },
  '20240907.pdf': { kind: 'forum', year: 2024 },
};

export interface PublicationItem extends Publication {
  kind: PublicationKind;
  year?: number;
  pages: number;
  /** The first page is nearly all white paper: the page shows a text cover in its place. */
  plain?: boolean;
  bytes: number;
  /** The id of the event this document belongs to: the date its file name starts with. */
  eventId?: string;
}

/** "9.5 MB", "183 KB": the file size as a reader expects it. */
export function fileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}

export const PAGE_COUNT: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `${n} 頁`,
  ja: (n) => `${n} ページ`,
  en: (n) => (n === 1 ? '1 page' : `${n} pages`),
};

/**
 * The publications in groups by kind, newest first inside a group: by year,
 * and inside one year the later item of the list first (the list is in the
 * order of time). An item with no year comes last.
 * `eventIds` are the ids of the event pages that exist.
 */
export function publicationGroups(eventIds: ReadonlySet<string>): { kind: PublicationKind; items: PublicationItem[] }[] {
  const items = PUBLICATIONS.map((p, index): PublicationItem & { index: number } => {
    const details = PUBLICATION_DETAILS[p.file];
    const m = (pubMeta as Record<string, { pages: number; bytes: number; plain?: boolean }>)[p.file];
    if (!details || !m) {
      throw new Error(`Publication "${p.file}" has no entry in PUBLICATION_DETAILS or in publication-meta.json. Add it, and run \`npm run publications:covers\`.`);
    }
    const date = p.file.match(/^(\d{8})/)?.[1];
    return { ...p, ...details, ...m, eventId: date && eventIds.has(date) ? date : undefined, index };
  });
  return PUBLICATION_KINDS.map((kind) => ({
    kind,
    items: items
      .filter((i) => i.kind === kind)
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || (a.year === undefined ? a.index - b.index : b.index - a.index))
      .map(({ index: _index, ...rest }) => rest),
  }));
}

/**
 * The page of 出版品:
 * - `lead`: the newest issue of the magazine, shown large;
 * - `issues`: the other issues, newest first;
 * - `forumYears`: the forum papers by year, newest year first, as the timeline of 關於本會 is;
 * - `basic`: the charter and the position paper.
 */
export function publicationPage(eventIds: ReadonlySet<string>): {
  lead: PublicationItem; issues: PublicationItem[]; forumYears: { year: number; items: PublicationItem[] }[]; basic: PublicationItem[];
} {
  const groups = publicationGroups(eventIds);
  const of = (kind: PublicationKind) => groups.find((g) => g.kind === kind)!.items;
  const [lead, ...issues] = of('magazine');
  const forumYears: { year: number; items: PublicationItem[] }[] = [];
  for (const item of of('forum')) {
    if (item.year === undefined) throw new Error(`Forum paper "${item.file}" has no year in PUBLICATION_DETAILS.`);
    const last = forumYears[forumYears.length - 1];
    if (last && last.year === item.year) last.items.push(item);
    else forumYears.push({ year: item.year, items: [item] });
  }
  return { lead, issues, forumYears, basic: of('basic') };
}

/** The language of the documents. All sixteen are in TW Mandarin. */
export const PUBLICATION_LANGUAGE: Record<Locale, string> = {
  'zh-tw': '台灣華語',
  ja: '台湾華語',
  en: 'Taiwanese Mandarin',
};

/** The link from a document to the page of its event. */
export const EVENT_PAGE_LABEL: Record<Locale, string> = {
  'zh-tw': '活動紀錄',
  ja: '活動の記録',
  en: 'Event page',
};
