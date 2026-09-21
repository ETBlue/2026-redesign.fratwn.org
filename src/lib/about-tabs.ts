// src/lib/about-tabs.ts
//
// 關於本會 is three sub-pages, not one long scroll: the 大事紀 timeline, the
// board roster, and the 出版品 list. Each is its own route with its own <title>
// and <h1>, and the strip at the top of all three is ordinary navigation —
// links with aria-current — for the same reason the year selector is
// (src/components/YearNav.astro): the site ships no client-side JavaScript, so
// a panel switcher would need either JS or a :target/radio hack that leaves the
// three states sharing one URL, one title and one heading.
//
// This module is the single source of truth for the three labels. They are the
// *page headings* as well as the tab labels — Roster.astro and
// Publications.astro both read their heading from here — so a tab can never
// disagree with the page it opens.
//
// The wording is transcribed from the legacy pages' own section headings
// (`div.comming` in legacy/About{,JP,EN}.html), not translated here. Where the
// legacy #PC and #mobile trees disagree the desktop one wins, as it does for
// the publications list; see README, "The About page's publications".
//
//   milestones   About.html    #PCH  大事紀
//                AboutJP.html  #PCH  主要なイベント   (#mobileH says "Events")
//                AboutEN.html  #PCH  Events
//   roster       About.html          福和會成員
//                AboutJP.html        会員
//                AboutEN.html        Board Members
//   publications — the legacy EN and JP About pages have no publications
//                section at all, so these are Publications.astro's own words,
//                which predate this split.
import type { Locale } from './locale';
import type { TabTable } from './tab-strip';

export const ABOUT_TABS = ['milestones', 'roster', 'publications'] as const;
export type AboutTab = (typeof ABOUT_TABS)[number];

/**
 * Path under the locale root. The timeline keeps the bare `about/` it has always
 * had, so every existing link — and the About.html legacy stub, which maps there
 * — still lands on a real page rather than a redirect to a new sub-path.
 */
export const TAB_PATH: Record<AboutTab, string> = {
  milestones: 'about/',
  roster: 'about/roster/',
  publications: 'about/publications/',
};

export const TAB_LABEL: Record<AboutTab, Record<Locale, string>> = {
  milestones: { 'zh-tw': '大事紀', ja: '主要なイベント', en: 'Events' },
  roster: { 'zh-tw': '福和會成員', ja: '会員', en: 'Board Members' },
  publications: { 'zh-tw': '出版品', ja: '刊行物', en: 'Publications' },
};

/** Accessible name for the strip itself, so it is not just "navigation". */
export const ABOUT_SECTION_LABEL: Record<Locale, string> = {
  'zh-tw': '關於本會',
  ja: '本会について',
  en: 'About',
};

/**
 * The same three facts in the shape src/components/TabStrip.astro consumes, so
 * that 關於本會 and 保守價值 share one component. The named exports above stay:
 * Roster.astro and Publications.astro read a single label from TAB_LABEL, and
 * the two About routes read a single path from TAB_PATH.
 */
export const ABOUT_TAB_TABLE: TabTable<AboutTab> = {
  tabs: ABOUT_TABS,
  path: TAB_PATH,
  label: TAB_LABEL,
  sectionLabel: ABOUT_SECTION_LABEL,
};
