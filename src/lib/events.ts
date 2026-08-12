import type { EventData } from '../content/schema';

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
