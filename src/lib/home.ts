// src/lib/home.ts
//
// The pure parts of the home page, src/pages/[locale]/index.astro: the short
// labels it needs, and the small rules that pick what it shows. They live here,
// not in the page, so the tests can check them without building the site.
//
// **Every sentence the home page shows comes from src/content/**, through the
// helpers below: the first paragraph of a page, the first line of the 關於本會
// timeline, the newest days and opinions. The tables here hold only short
// labels — section headings and the count lines — and nothing that makes a
// claim about the organisation. The counts are computed from the content at
// build time, so they cannot go stale.
import type { Locale } from './locale';
import { VALUE_POINTS, type ValuePoint } from './value-points';

/** The headings of the home page's sections. */
// The 十分鐘知天下 and 保守觀點 sections use VALUES_TAB_LABEL, the names the
// rest of the site gives them.
export const HOME_HEADING: Record<'work' | 'events', Record<Locale, string>> = {
  work: { 'zh-tw': '本會工作', ja: '主な活動', en: 'What we do' },
  events: { 'zh-tw': '最新活動', ja: '最新の活動', en: 'Latest events' },
};

/** The name of the events item in 本會工作. Events are split over two nav sections. */
export const EVENTS_LABEL: Record<Locale, string> = {
  'zh-tw': '活動',
  ja: '活動',
  en: 'Events',
};

/** The link at the foot of a list that opens the whole list. */
export const SEE_ALL: Record<Locale, string> = {
  'zh-tw': '查看全部',
  ja: 'すべて見る',
  en: 'See all',
};

/** "56 events, 2018–2026", per locale. */
export const EVENT_COUNT: Record<Locale, (n: number, from: number, to: number) => string> = {
  'zh-tw': (n, from, to) => `${from}–${to} 年，共 ${n} 場活動`,
  ja: (n, from, to) => `${from}〜${to}年、${n}件の活動`,
  en: (n, from, to) => `${n} events, ${from}–${to}`,
};

/** "2,087 days", per locale. */
export const DAY_COUNT: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `共 ${n.toLocaleString('en-US')} 天`,
  ja: (n) => `${n.toLocaleString('en-US')}日分`,
  en: (n) => `${n.toLocaleString('en-US')} days`,
};

/** "309 pieces", per locale. */
export const OPINION_COUNT: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `共 ${n} 篇`,
  ja: (n) => `${n}本`,
  en: (n) => (n === 1 ? '1 piece' : `${n} pieces`),
};

/** Bold, italics and links taken out of one line of Markdown, leaving its words. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(\*|_)(.+?)\1/g, '$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The first plain paragraph of a page's Markdown body, as text.
 *
 * Skips headings, list items, quotes, images and blank lines, so it finds the
 * page's own introduction. `undefined` when the page has no such paragraph:
 * the conservative-values pages in English and Japanese are a title and
 * nothing else.
 */
export function firstParagraph(body: string | undefined): string | undefined {
  if (!body) return undefined;
  const blocks = body.split(/\n\s*\n/);
  for (const block of blocks) {
    const text = block.trim();
    if (text === '') continue;
    if (/^(#|[-*+] |\d+\. |>|!\[|<|---)/.test(text)) continue;
    const plain = plainText(text);
    if (plain !== '') return plain;
  }
  return undefined;
}

/**
 * The first entry of the 關於本會 timeline — `- **2018.12.10** 福和會宣布創立記者會`
 * gives `{ date: '2018.12.10', text: '福和會宣布創立記者會' }`. The date stays in
 * the timeline's own form, as the page prints it.
 */
export function firstTimelineEntry(
  body: string | undefined,
): { date: string; text: string } | undefined {
  if (!body) return undefined;
  const match = body.match(/^[-*] \*\*([^*]+)\*\*\s+(.+)$/m);
  if (!match) return undefined;
  return { date: match[1].trim(), text: plainText(match[2]) };
}

/** The `n` newest ISO dates, newest first. The input order does not matter. */
export function newestDates(dates: readonly string[], n: number): string[] {
  return [...dates].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)).slice(0, n);
}

/** First and last year of a set of ISO dates, and how many there are. */
export function dateSpan(dates: readonly string[]): { count: number; from: number; to: number } | undefined {
  if (dates.length === 0) return undefined;
  const years = dates.map((d) => Number(d.slice(0, 4)));
  return { count: dates.length, from: Math.min(...years), to: Math.max(...years) };
}

/**
 * The line a 十分鐘知天下 day shows on the home page: the first item the old page
 * also put in its 焦點 block, or the first item when none is marked.
 */
export function dayHeadline(items: readonly { text: string; focus?: boolean }[]): string | undefined {
  return (items.find((i) => i.focus) ?? items[0])?.text;
}

/**
 * The first plain paragraph of a page's Markdown body that contains `word`,
 * as text. The home page quotes the 保守價值 page's own sentence on democracy
 * with it, rather than writing a new one.
 */
export function paragraphWith(body: string | undefined, word: string): string | undefined {
  if (!body) return undefined;
  for (const block of body.split(/\n\s*\n/)) {
    const text = block.trim();
    if (/^(#|[-*+] |\d+\. |>|!\[|<|---)/.test(text)) continue;
    const plain = plainText(text);
    if (plain.includes(word)) return plain;
  }
  return undefined;
}

/** The first sentence of a text: up to and including the first 。？！?! */
export function firstSentence(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const m = text.match(/^.*?[。？！?!](?=\s|$|[^」』）)])/);
  return (m ? m[0] : text).trim();
}

/** "Our guests come from …", per locale. No count: the hero must not change
 * when one more guest is added. */
export const GUEST_FACT: Record<Locale, (places: string[]) => string> = {
  'zh-tw': (p) => `座上賓來自${p.slice(0, -1).join('、')}與${p[p.length - 1]}`,
  ja: (p) => `${p.join('、')}からの来賓`,
  en: (p) => {
    const the = (x: string) => (/^(United|Philippines|Netherlands)/.test(x) ? `the ${x}` : x);
    const q = p.map(the);
    return `Our guests come from ${q.slice(0, -1).join(', ')} and ${q[q.length - 1]}`;
  },
};

/** The source line under the quotation. */
export const QUOTE_SOURCE: Record<Locale, string> = {
  'zh-tw': '本會〈保守價值〉',
  ja: '本会「保守的価値」より',
  en: 'From our page on conservative values',
};

/** Shown beside the quotation when it is the TW Mandarin original on a ja or en page. */
export const QUOTE_ORIGINAL: Record<Locale, string> = {
  'zh-tw': '',
  ja: '原文（台湾華語）',
  en: 'Original in Taiwanese Mandarin',
};

/**
 * What the home hero quotes: the six value points of the 保守價值 page, in the
 * NPO's own words (src/lib/value-points.ts). zh-tw and ja have their own
 * wording. English has none, so it quotes the TW Mandarin original, with
 * `lang` so the page can label it as such. Quoted, never rewritten.
 */
export function heroValuePoints(locale: Locale): { points: readonly ValuePoint[]; lang?: string } {
  const own = VALUE_POINTS[locale];
  if (own && own.length > 0) return { points: own };
  return { points: VALUE_POINTS['zh-tw']!, lang: 'zh-Hant' };
}
