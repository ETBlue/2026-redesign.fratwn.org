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
import { VALUE_POINTS, VALUE_POINTS_EN_DRAFT, type ValuePoint } from './value-points';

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

/**
 * The visible text of the link at the foot of a short list that opens the
 * whole list (MoreLink.astro). One word, so it does not repeat the heading.
 */
export const MORE: Record<Locale, string> = {
  'zh-tw': '更多',
  ja: 'もっと見る',
  en: 'More',
};

/**
 * The hidden text that follows MORE in the same link: the name of the list,
 * so each "more" link on a page has its own name for a screen reader
 * (更多保守觀點, もっと見る：保守観点, More FRA Points of View).
 */
export function moreOf(locale: Locale, name: string): string {
  return locale === 'zh-tw' ? name : locale === 'ja' ? `：${name}` : ` ${name}`;
}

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

/**
 * What the home hero quotes: the six value points of the 保守價值 page
 * (src/lib/value-points.ts). zh-tw and ja have the organisation's own
 * wording. English has none, so it gets the draft translation, marked with
 * `draft` (nothing on the page marks it; see docs/open-questions.md, Q7).
 * Quoted, never rewritten.
 */
export function heroValuePoints(locale: Locale): { points: readonly ValuePoint[]; draft?: true } {
  const own = VALUE_POINTS[locale];
  if (own && own.length > 0) return { points: own };
  return { points: VALUE_POINTS_EN_DRAFT, draft: true };
}
