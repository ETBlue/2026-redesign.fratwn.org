// src/lib/daily-news.ts
//
// The two rules a 十分鐘知天下 day page needs, kept out of the component so
// they can be tested without building the site.
//
//   groupByArea()   — how the day's items are laid out (decision 20).
//   withNeighbours() — what the previous and next day links point at.
//
// Plus dayPath(), the one place that spells out a day page's URL, the same job
// src/lib/slugs.ts does for events and articles. A day page has no title, so
// its URL is the date alone (decision 22).
import { DAILY_NEWS_AREAS } from '../content/schema';
import { VALUES_SECTION_PATH } from './values-tabs';

export type DailyNewsArea = (typeof DAILY_NEWS_AREAS)[number];

/**
 * The archive index itself, so no component spells the path out twice.
 *
 * It nests under 保守價值 since decision 31 —
 * `/{locale}/conservative-values/daily-news/` — and the prefix is read from
 * src/lib/values-tabs.ts rather than written again here.
 */
export const DAILY_NEWS_PATH = `${VALUES_SECTION_PATH}daily-news/`;

/**
 * The same path without its trailing slash, which is the shape
 * src/components/YearNav.astro takes as its `section`: it appends `/` for the
 * newest year and `/{year}/` for the rest.
 */
export const DAILY_NEWS_SECTION = DAILY_NEWS_PATH.slice(0, -1);

/** The site-relative path of one day, ready for getRelativeLocaleUrl(). */
export function dayPath(date: string): string {
  return `${DAILY_NEWS_PATH}${date}/`;
}

/**
 * One year of the archive: `conservative-values/daily-news/2023/`.
 *
 * The newest year has no page of its own. `conservative-values/daily-news/`
 * serves it, exactly the way `/domestic/` serves the newest year of 國內活動 and
 * src/pages/[locale]/[section]/[year].astro builds only the years before it.
 */
export function yearPath(year: number | string): string {
  return `${DAILY_NEWS_PATH}${year}/`;
}

/**
 * What one segment after `conservative-values/daily-news/` means.
 *
 * Both shapes share a route file, so this is the rule that tells them apart:
 * four digits is a year, a full ISO date is a day, anything else is neither.
 * The two can never be confused — `2026` has no dashes and `2026-08-10` is
 * eleven characters long, so neither pattern can match the other's string.
 */
export type DailyNewsSegment =
  | { kind: 'year'; year: number }
  | { kind: 'day'; date: string };

export function readSegment(segment: string): DailyNewsSegment | undefined {
  if (/^\d{4}$/.test(segment)) return { kind: 'year', year: Number(segment) };
  if (/^\d{4}-\d{2}-\d{2}$/.test(segment)) return { kind: 'day', date: segment };
  return undefined;
}

/**
 * The archive's years, newest first, with how many dates each one lists.
 *
 * The same shape src/components/YearNav.astro takes, and the same order
 * groupByYear() gives the event sections, so the daily-news archive and an
 * event listing drive one component with one kind of data.
 *
 * ISO dates sort lexicographically, so this needs no Date parsing and cannot
 * drift with the machine's time zone.
 */
export function archiveYears(
  dates: readonly string[],
): Array<{ year: number; count: number }> {
  const counts = new Map<number, number>();
  for (const date of dates) {
    const year = Number(date.slice(0, 4));
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year - a.year);
}

export interface AreaGroup<T> {
  /** Absent on the last group, which holds the items that carry no area. */
  area?: DailyNewsArea;
  items: T[];
}

/**
 * The day's items, grouped by world region.
 *
 * Grouped on the value, **not** split on runs. The 分區 items of one area do
 * arrive as one unbroken run, but a 焦點 highlight that matched no 分區 item is
 * appended at the end of the list, so an area can appear twice — 2025-10-10 has
 * four areas over five runs. Splitting on runs would print 印太 twice on that
 * page, which is exactly the repetition this layout exists to remove.
 *
 * Groups come out in DAILY_NEWS_AREAS order — the order the old page printed
 * its four banners in — so every day page reads the same way round. An area
 * with no items that day is skipped rather than printed empty.
 *
 * The 128 items with no area (all of them 2020 and 2021 highlights whose own
 * marker could not be read; see the note on `area` in src/content/schema.ts)
 * form one last group with no heading, rather than being dropped or guessed at.
 *
 * Order inside a group is the order of `items`, untouched. Every item goes into
 * exactly one group, so nothing is lost and nothing is printed twice.
 */
export function groupByArea<T extends { area?: DailyNewsArea }>(
  items: readonly T[],
): AreaGroup<T>[] {
  const byArea = new Map<DailyNewsArea, T[]>();
  const noArea: T[] = [];

  for (const item of items) {
    if (item.area === undefined) {
      noArea.push(item);
      continue;
    }
    const bucket = byArea.get(item.area);
    if (bucket) bucket.push(item);
    else byArea.set(item.area, [item]);
  }

  const groups: AreaGroup<T>[] = [];
  for (const area of DAILY_NEWS_AREAS) {
    const found = byArea.get(area);
    if (found) groups.push({ area, items: found });
  }
  if (noArea.length > 0) groups.push({ items: noArea });
  return groups;
}

export interface DayNeighbours {
  date: string;
  /** The day before this one **in the archive**, not the calendar day before. */
  prev?: string;
  next?: string;
}

/**
 * Every day, oldest first, with the day either side of it.
 *
 * Neighbours are taken from the list of days that actually have a page, so a
 * gap is stepped over rather than linked into a 404. The archive has plenty:
 * 2020 starts in November, 2021 is nine days short, and 2025-10-29 is listed on
 * the index but never had a page at all — so 2025-10-28's next day is
 * 2025-10-30.
 *
 * ISO dates sort lexicographically, so this needs no Date parsing and cannot
 * drift with the machine's time zone.
 */
export function withNeighbours(dates: readonly string[]): DayNeighbours[] {
  const sorted = [...dates].sort();
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1]) {
      throw new Error(`${sorted[i]} is listed twice; a day page must have one date`);
    }
  }
  return sorted.map((date, i) => ({
    date,
    prev: i > 0 ? sorted[i - 1] : undefined,
    next: i < sorted.length - 1 ? sorted[i + 1] : undefined,
  }));
}

/**
 * The dates of one year in groups by month, for the grid of dates: the newest
 * month first, the days of a month in the order of the calendar.
 */
export function monthsOf(dates: readonly string[]): Array<{ month: string; days: string[] }> {
  const byMonth = new Map<string, string[]>();
  for (const date of dates) {
    const month = date.slice(0, 7);
    byMonth.set(month, [...(byMonth.get(month) ?? []), date]);
  }
  return [...byMonth.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map((month) => ({ month, days: byMonth.get(month)!.sort() }));
}

/**
 * The items of one area that the index page shows for the newest day: at
 * most `limit`, the marked ones (焦點) before the others, in the day's order.
 */
export function leadItems<T extends { focus?: boolean }>(items: readonly T[], limit: number): T[] {
  const marked = items.filter((i) => i.focus);
  const others = items.filter((i) => !i.focus);
  const chosen = new Set([...marked, ...others].slice(0, limit));
  return items.filter((i) => chosen.has(i));
}

/**
 * The page's own sentence, short enough for the head band: without the name
 * at its start and without the full stop.
 */
export function shortIntro(text: string | undefined, name: string): string | undefined {
  if (text === undefined) return undefined;
  return text.trim().replace(new RegExp(`^${name}[，,、\\s]*`), '').replace(/[。.]$/, '');
}
