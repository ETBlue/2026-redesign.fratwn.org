// src/lib/countries.ts
//
// 國際交流 by country. An event of that section names its countries in
// `countries` (ISO 3166 alpha-2, lower case). The section's first page shows
// all events; each country has a page, `international/<code>/`. An event
// with two countries is on both pages.
import type { Locale } from './locale';

/** The names of the countries, per locale. Every code an event uses must be here (tests/countries.test.ts). */
export const COUNTRY_NAME: Record<string, Record<Locale, string>> = {
  jp: { 'zh-tw': '日本', ja: '日本', en: 'Japan' },
  us: { 'zh-tw': '美國', ja: 'アメリカ', en: 'United States' },
  kr: { 'zh-tw': '韓國', ja: '韓国', en: 'South Korea' },
  ph: { 'zh-tw': '菲律賓', ja: 'フィリピン', en: 'Philippines' },
  au: { 'zh-tw': '澳洲', ja: 'オーストラリア', en: 'Australia' },
  tw: { 'zh-tw': '台灣', ja: '台湾', en: 'Taiwan' },
};

/** The first item of the row: every event of the section. */
export const ALL_LABEL: Record<Locale, string> = { 'zh-tw': '全部', ja: 'すべて', en: 'All' };

/** The accessible name of the row of countries. */
export const COUNTRIES_LABEL: Record<Locale, string> = { 'zh-tw': '國家', ja: '国', en: 'Countries' };

/** The path of the section's page for a country, inside the locale. */
export function countryPath(code: string): string {
  return `international/${code}/`;
}

interface Dated { data: { date: string; countries?: string[] } }

/** The events of one country, in the order given. */
export function eventsOf<T extends Dated>(events: readonly T[], code: string): T[] {
  return events.filter((e) => e.data.countries?.includes(code));
}

/**
 * The countries of a list of events, with the number of events of each:
 * the largest first; with the same number, the one with the newest event
 * first; then the order in which the events name them (newest event first).
 */
export function countryGroups<T extends Dated>(events: readonly T[]): { code: string; count: number; newest: string }[] {
  const sorted = [...events].sort((a, b) => b.data.date.localeCompare(a.data.date));
  const groups = new Map<string, { code: string; count: number; newest: string }>();
  for (const e of sorted) {
    for (const code of e.data.countries ?? []) {
      const g = groups.get(code);
      if (g) g.count += 1;
      else groups.set(code, { code, count: 1, newest: e.data.date });
    }
  }
  // Array.prototype.sort is stable, so the order of first mention breaks the last tie.
  return [...groups.values()].sort((a, b) => b.count - a.count || b.newest.localeCompare(a.newest));
}

/**
 * The row under the band of 國際交流 (YearRow.astro): 全部 with the count
 * of all events, then one item per country. `current` is '' on the first
 * page, or a country's code.
 */
export function countryRow<T extends Dated>(
  events: readonly T[],
  locale: Locale,
  current: string,
): { path: string; label: string; count: number; current: boolean }[] {
  return [
    { path: 'international/', label: ALL_LABEL[locale], count: events.length, current: current === '' },
    ...countryGroups(events).map((g) => ({
      path: countryPath(g.code),
      label: COUNTRY_NAME[g.code]?.[locale] ?? g.code.toUpperCase(),
      count: g.count,
      current: current === g.code,
    })),
  ];
}
