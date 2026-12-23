// src/lib/alliance.ts
//
// The 國際夥伴交流 section of the home page: three columns that show 福和會's work
// with partners in Taiwan, the United States and Japan.
//
// **How an event gets into a column.** One optional line in its event.yaml:
//
//   alliance: tw   # held in Taiwan, with guests from several partner countries
//   alliance: us   # work with partners from the United States
//   alliance: jp   # work with partners in or from Japan
//
// Nothing else is needed. The home page reads the field, sorts by date and
// shows the newest ALLIANCE_ITEMS events of each column. To add a new event
// to the section, write the line in the new event.yaml; the home page itself
// is never edited. An event with no line is not in the section.
//
// One event goes in one column, so no event is shown twice. For an event
// with guests from both the US and Japan, held in Taiwan, use `tw`.
import type { Locale } from './locale';

export const ALLIANCE_KEYS = ['tw', 'us', 'jp'] as const;
export type AllianceKey = (typeof ALLIANCE_KEYS)[number];

/** How many events a column shows. */
export const ALLIANCE_ITEMS = 3;

export interface AllianceColumn<E> {
  key: AllianceKey;
  /** The newest events of the column, newest first, at most `limit`. */
  items: E[];
  /** Every event of the column, shown or not. */
  count: number;
  /** The year of the column's first event. */
  since: number | undefined;
}

/** The three columns, always in the order Taiwan, the US, Japan. */
export function allianceColumns<E extends { data: { date: string; alliance?: AllianceKey } }>(
  events: readonly E[],
  limit = ALLIANCE_ITEMS,
): AllianceColumn<E>[] {
  return ALLIANCE_KEYS.map((key) => {
    // ISO dates sort as strings, so no Date and no time zone is involved.
    const mine = events.filter((e) => e.data.alliance === key).sort((a, b) => b.data.date.localeCompare(a.data.date));
    const first = mine.at(-1);
    return { key, items: mine.slice(0, limit), count: mine.length, since: first ? Number(first.data.date.slice(0, 4)) : undefined };
  });
}

type Labels = Record<Locale, string>;

export const ALLIANCE_HEADING: Labels = {
  'zh-tw': '國際夥伴交流',
  ja: '国際パートナーとの交流',
  en: 'With our partners',
};

export const ALLIANCE_LEDE: Labels = {
  'zh-tw': '福和會與各國夥伴一起做的事，取自本會的活動紀錄。這裡列出在台灣，以及與美國、日本夥伴的交流。',
  ja: '福和会が各国のパートナーとともに行ってきた活動です。ここでは台湾での活動と、米国・日本のパートナーとの交流を紹介します。',
  en: 'What FRA has done with partners in many countries, from its own event reports. This selection shows work in Taiwan and with partners from the United States and Japan.',
};

/** The link under the lede, to the full 國際交流 list. The partners are not only these three. */
export const ALLIANCE_MORE: Labels = {
  'zh-tw': '所有國際交流',
  ja: '国際交流の一覧',
  en: 'All international exchanges',
};

export const ALLIANCE_NAME: Record<AllianceKey, Labels> = {
  tw: { 'zh-tw': '台灣', ja: '台湾', en: 'Taiwan' },
  us: { 'zh-tw': '美國', ja: '米国', en: 'United States' },
  jp: { 'zh-tw': '日本', ja: '日本', en: 'Japan' },
};

export const ALLIANCE_HEAD: Record<AllianceKey, Labels> = {
  tw: { 'zh-tw': '在台灣，與各國來賓同桌', ja: '台湾で、各国の来賓とともに', en: 'In Taiwan, with guests from abroad' },
  us: { 'zh-tw': '與美國夥伴的交流', ja: '米国のパートナーとの交流', en: 'With partners from the United States' },
  jp: { 'zh-tw': '與日本夥伴的交流', ja: '日本のパートナーとの交流', en: 'With partners in Japan' },
};

/** "6 場活動，2019 年起", per locale. */
export const ALLIANCE_COUNT: Record<Locale, (n: number, since: number) => string> = {
  'zh-tw': (n, since) => `${since} 年起，共 ${n} 場活動`,
  ja: (n, since) => `${since}年から、${n}件の活動`,
  en: (n, since) => `${n === 1 ? '1 event' : `${n} events`} since ${since}`,
};

/** Shown on ja and en when a title has no translation: the site's usual rule. */
export const ALLIANCE_FALLBACK: Labels = {
  'zh-tw': '',
  ja: '日本語訳のない題名は、台湾華語の原文を表示しています。',
  en: 'Titles not yet available in English are shown in Taiwanese Mandarin.',
};
