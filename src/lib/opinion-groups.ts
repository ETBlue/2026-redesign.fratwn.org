// src/lib/opinion-groups.ts
//
// The 保守觀點 list in groups, one per year, for the page of its own.
//
// The list is in the organisation's own order, newest first. The newest part
// carries dates; from some item on the cards have no date. So:
//
//   - an item before the first item without a date goes to the group of its
//     own year;
//   - the first item without a date, and every item after it, go to one last
//     group with no year.
//
// Inside a group the items keep their order.
import type { Locale } from './locale';

export interface OpinionGroup<T> {
  /** The id of the group's section on the page: `y2026`, or `y-earlier`. */
  id: string;
  /** The year, or undefined for the last group. */
  year?: string;
  items: T[];
}

export const EARLIER_ID = 'y-earlier';

export function groupOpinions<T extends { date?: string }>(items: readonly T[]): OpinionGroup<T>[] {
  const firstUndated = items.findIndex((o) => o.date === undefined);
  const dated = firstUndated === -1 ? items : items.slice(0, firstUndated);
  const rest = firstUndated === -1 ? [] : items.slice(firstUndated);

  const byYear = new Map<string, T[]>();
  for (const o of dated) {
    const year = o.date!.slice(0, 4);
    byYear.set(year, [...(byYear.get(year) ?? []), o]);
  }
  const groups: OpinionGroup<T>[] = [...byYear.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map((year) => ({ id: `y${year}`, year, items: byYear.get(year)! }));
  if (rest.length > 0) groups.push({ id: EARLIER_ID, items: rest });
  return groups;
}

/** How many items of a group show before its disclosure. */
export const GROUP_FIRST = 12;

/** The name of the last group, which has no year. */
export const EARLIER_LABEL: Record<Locale, string> = {
  'zh-tw': '更早',
  ja: 'それ以前',
  en: 'Earlier',
};

export const OPINION_YEARS_LABEL: Record<Locale, string> = {
  'zh-tw': '年份',
  ja: '年',
  en: 'Years',
};

export const OPINION_MORE: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `顯示其餘 ${n} 篇`,
  ja: (n) => `残りの ${n} 本を表示`,
  en: (n) => `Show the other ${n}`,
};
