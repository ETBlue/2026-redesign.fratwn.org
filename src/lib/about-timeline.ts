// src/lib/about-timeline.ts
// The 大事紀 list of 關於本會, as data: entries, their years, and the event
// page each entry belongs to.
//
// The source is src/content/pages/about/<locale>.md: one line per entry,
// `- **2019.02.27~03.02** text`. The three files are three separate lists.
// The TW Mandarin list is the full one (45 entries); en has 37 and ja 31.
// A page in en or ja shows every entry of the full list: its own wording
// where it has one, the TW Mandarin wording (marked with `lang`) where not.
import type { Locale } from './locale';

export interface RawEntry {
  /** `<iso>#<n>`: the date, and the entry's place among entries of that date. */
  key: string;
  /** The first day, YYYY-MM-DD. */
  iso: string;
  /** The date as the source writes it, for example 2019.02.27~03.02. */
  date: string;
  text: string;
}

export interface TimelineEntry extends RawEntry {
  /** Set when the wording is the TW Mandarin one on a page in another language. */
  lang?: 'zh-Hant';
}

const LINE = /^- \*\*(\d{4})\.(\d{1,2})\.(\d{1,2})([^*]*)\*\* (.+)$/;

/** The entries of one Markdown file, in the file's order. Throws on a list line it cannot read. */
export function parseTimeline(markdown: string): RawEntry[] {
  const seen = new Map<string, number>();
  const out: RawEntry[] = [];
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('- ')) continue;
    const m = line.match(LINE);
    if (!m) throw new Error(`about timeline: cannot read the line "${line.slice(0, 60)}"`);
    const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    const n = seen.get(iso) ?? 0;
    seen.set(iso, n + 1);
    out.push({ key: `${iso}#${n}`, iso, date: `${m[1]}.${m[2]}.${m[3]}${m[4]}`, text: m[5].trim() });
  }
  return out;
}

/**
 * Entries of en or ja that are the same entry as a TW Mandarin one under
 * another date. The en list dates the third 左右大論壇 2026.01.07; the TW
 * Mandarin list and the event page say 2026.01.17. The en date is shown as
 * written.
 */
export const SAME_ENTRY: Partial<Record<Locale, Record<string, string>>> = {
  en: { '2026-01-07#0': '2026-01-17#0' },
};

/**
 * One list for a page: every entry of the full (TW Mandarin) list, in this
 * locale's wording where it has one, plus the entries only this locale has.
 * Each entry's `key` is the full list's key where there is one.
 */
export function mergeTimeline(full: readonly RawEntry[], own: readonly RawEntry[], same: Record<string, string> = {}): TimelineEntry[] {
  const fullKeys = new Set(full.map((e) => e.key));
  const ownByFullKey = new Map<string, RawEntry>();
  const extra: TimelineEntry[] = [];
  for (const e of own) {
    const key = same[e.key] ?? e.key;
    if (fullKeys.has(key)) ownByFullKey.set(key, e);
    else extra.push({ ...e });
  }
  const merged: TimelineEntry[] = full.map((e) => {
    const mine = ownByFullKey.get(e.key);
    return mine ? { ...mine, key: e.key, iso: e.iso } : { ...e, lang: 'zh-Hant' };
  });
  return [...merged, ...extra];
}

/**
 * The event page of an entry, where the event's id is not simply the entry's
 * date. `null`: the entry has no event page although an event has its date.
 *
 * - 2021.06.13 and 2021.06.25: the list and the event pages give these two
 *   the opposite dates. Each entry is tied to the event it describes.
 * - 2025.10.18 and 2026.04.11: two entries and two events share the date.
 */
export const ENTRY_EVENT: Record<string, string | null> = {
  '2021-06-25#0': '20210613',
  '2021-06-13#0': '20210625',
  '2025-10-18#0': '20251018-2',
  '2025-10-18#1': '20251018',
  '2026-04-11#0': '20260411',
  '2026-04-11#1': '20260411-2',
};

/** The id of the event page of a full-list entry, if there is one. */
export function eventIdFor(key: string, eventIds: ReadonlySet<string>): string | undefined {
  if (key in ENTRY_EVENT) return ENTRY_EVENT[key] ?? undefined;
  const [iso, n] = key.split('#');
  if (n !== '0') return undefined;
  const id = iso.replaceAll('-', '');
  return eventIds.has(id) ? id : undefined;
}

/**
 * Entries about the organisation itself, not about one event: the founding
 * and each new chairman. The page sets them larger; the two about a chairman
 * link to the roster.
 */
export const ORGANISATION_ENTRIES: Record<string, 'founding' | 'chair'> = {
  '2018-12-10#0': 'founding',
  '2020-02-10#0': 'chair',
  '2025-03-18#0': 'chair',
};

/**
 * Years, newest first, and inside a year the newest entry first. A visitor
 * first wants to know what the organisation does now; the introduction above
 * the list already gives the founding date. Entries of one day keep the
 * source's order.
 */
export function timelineYears<T extends { iso: string }>(entries: readonly T[]): { year: number; entries: T[] }[] {
  const sorted = entries.map((e, i) => ({ e, i })).sort((a, b) => (a.e.iso < b.e.iso ? 1 : a.e.iso > b.e.iso ? -1 : a.i - b.i));
  const years: { year: number; entries: T[] }[] = [];
  for (const { e } of sorted) {
    const year = Number(e.iso.slice(0, 4));
    const last = years[years.length - 1];
    if (last && last.year === year) last.entries.push(e);
    else years.push({ year, entries: [e] });
  }
  return years;
}

/** `12.10` or `02.27~03.02`: the date inside its year, with two-digit month and day. */
export function dayOfYear(date: string): string {
  const [, rest] = date.match(/^\d{4}\.(.*)$/) ?? [];
  return (rest ?? date).replace(/\d+/g, (d) => d.padStart(2, '0'));
}

/** The heading of the list. */
export const TIMELINE_LABEL: Record<Locale, string> = {
  'zh-tw': '大事紀',
  ja: '主要なイベント',
  en: 'Timeline',
};

/** The number of entries, in the head band of the 大事紀 page. */
export const ENTRY_COUNT: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `${n} 則`,
  ja: (n) => `${n} 件`,
  en: (n) => `${n} entries`,
};

/** The accessible name of the row of year links. */
export const YEARS_LABEL: Record<Locale, string> = {
  'zh-tw': '年份',
  ja: '年',
  en: 'Years',
};

/** "16 documents": the count of publications. */
export const DOCUMENT_COUNT: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `${n} 份文件`,
  ja: (n) => `${n}点`,
  en: (n) => (n === 1 ? '1 document' : `${n} documents`),
};

/** A small mark on an entry shown in TW Mandarin on a page in another language. */
export const ORIGINAL_MARK: Record<Locale, string> = {
  'zh-tw': '',
  ja: '華語',
  en: 'TW',
};

/** The newest years are shown whole. An older year shows its main entries; the rest opens on a click. */
export const OPEN_YEARS = 2;
/** A year is folded only when at least this many entries would wait. */
const FOLD_MIN = 3;

/**
 * One year for the page.
 * - `lead`: the newest entry with a photograph that is not about the
 *   organisation itself (or, in a year with no such entry, the newest
 *   entry with a photograph). It gets the large picture. A picture shown
 *   whole (a poster) does not lead, and a picture that is not its event's
 *   cover does not lead; a year may have no lead.
 * - `shown`: the entries on the page at once.
 * - `folded`: the entries inside the year's <details>. They are in the HTML,
 *   so a search of the page and a reader without scripts get them.
 * Both lists keep the year's order (newest first).
 */
export function yearParts<T extends { org?: unknown; picture?: unknown; whole?: boolean; cover?: boolean }>(entries: readonly T[], open: boolean): { lead?: T; shown: T[]; folded: T[] } {
  const leads = (e: T) => Boolean(e.picture) && !e.whole && e.cover !== false;
  const lead = entries.find((e) => leads(e) && !e.org) ?? entries.find(leads);
  if (open) return { lead, shown: [...entries], folded: [] };
  const folded = entries.filter((e) => e !== lead && !e.org);
  if (folded.length < FOLD_MIN) return { lead, shown: [...entries], folded: [] };
  return { lead, shown: entries.filter((e) => e === lead || e.org), folded };
}

/** The text of the control that opens the rest of a year. */
export const MORE_LABEL: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `其餘 ${n} 則`,
  ja: (n) => `ほか ${n} 件`,
  en: (n) => (n === 1 ? '1 more entry' : `${n} more entries`),
};

/** The link back to the head of the page. */
export const TOP_LABEL: Record<Locale, string> = {
  'zh-tw': '回到頁首',
  ja: 'ページの先頭へ',
  en: 'Back to top',
};

/** One line under the heading, on a page that shows some entries in TW Mandarin. */
export const ORIGINAL_NOTE: Record<Locale, string> = {
  'zh-tw': '',
  ja: '「華語」の印がある項目は、台湾華語の原文のまま掲載しています。',
  en: 'Entries marked "TW" are shown in their Taiwanese Mandarin wording.',
};

// --- The picture of an entry ---

/** Pictures in landscape format that are not photographs of the event: a still of a video broadcast, a book cover. */
export const NOT_PHOTOGRAPHS: ReadonlySet<string> = new Set(['20191214_SB.jpg', '20191214_2.jpg']);

interface Picture { file: string; width: number; height: number }

/**
 * A photograph of people in a room is in landscape format. A poster, a
 * newspaper page or a scan is upright or square. A file named as a poster or
 * a logo is not a photograph in any format.
 */
export function isPhotograph(p: Picture): boolean {
  return p.width / p.height >= 1.2 && !/poster|logo/i.test(p.file) && !NOT_PHOTOGRAPHS.has(p.file);
}

/**
 * The picture of one entry, from its event's cover and gallery (in that order).
 * - The first photograph that the page does not show yet.
 * - With no photograph: the first other picture, shown whole (`whole`), never cut.
 * - Nothing, when every picture is already on the page.
 * `cover` says that the picture is the event's own cover. Only such a
 * picture leads a year: the event page chose it to stand for the event.
 */
export function pickPicture(candidates: readonly Picture[], used: ReadonlySet<string>): { file: string; whole: boolean; cover: boolean } | undefined {
  const free = candidates.filter((c) => !used.has(c.file));
  const photo = free.find(isPhotograph);
  if (photo) return { file: photo.file, whole: false, cover: photo === candidates[0] };
  const other = free.find((c) => !NOT_PHOTOGRAPHS.has(c.file));
  return other ? { file: other.file, whole: true, cover: other === candidates[0] } : undefined;
}
