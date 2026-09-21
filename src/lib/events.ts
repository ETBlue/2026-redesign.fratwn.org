import type { EventData } from '../content/schema';
import type { Locale } from './locale';

/**
 * What the list of press links under an event is called.
 *
 * It lives here because two places print the same list: EventCard.astro on the
 * listings and the event page itself. They used to disagree — the card had this
 * label and the page had none — so one table keeps them the same.
 */
export const COVERAGE_LABEL: Record<Locale, string> = {
  'zh-tw': '相關報導',
  ja: '関連報道',
  en: 'Coverage',
};

export interface LoadedEvent {
  slug: string;
  data: EventData;
}

export function sortNewestFirst<T extends LoadedEvent>(events: readonly T[]): T[] {
  return [...events].sort(
    (a, b) => b.data.date.localeCompare(a.data.date) || a.slug.localeCompare(b.slug),
  );
}

export function groupByYear<T extends LoadedEvent>(events: readonly T[]) {
  const buckets = new Map<number, T[]>();
  for (const e of events) {
    const year = Number(e.data.date.slice(0, 4));
    const bucket = buckets.get(year);
    if (bucket) bucket.push(e);
    else buckets.set(year, [e]);
  }
  return [...buckets.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({
      year,
      count: list.length,
      events: sortNewestFirst(list),
    }));
}
