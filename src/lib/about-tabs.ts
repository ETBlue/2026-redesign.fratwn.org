// src/lib/about-tabs.ts
//
// 關於本會 is four sub-pages, not one long scroll: the section's own page
// (the introduction), the 大事紀 timeline, the board roster, and the 出版品
// list. Each is its own route with its own <title> and <h1>, and the strip at
// the top of all four is ordinary navigation — links with aria-current — for
// the same reason the year selector is (src/components/YearNav.astro): the
// site ships no client-side JavaScript, so a panel switcher would need either
// JS or a :target/radio hack that leaves the four states sharing one URL,
// one title and one heading.
//
// This module is the single source of truth for the four labels. They are the
// *page headings* as well as the tab labels, so a tab can never disagree with
// the page it opens.
//
//   milestones   the first tab. Its key keeps the earlier name; its label is
//                the section's own name (關於本會 / 本会について / About),
//                because the page is the introduction.
//   timeline     the 大事紀 list, a page of its own at about/timeline/. Its
//                label is TIMELINE_LABEL in src/lib/about-timeline.ts (the
//                earlier English heading, "Events", is also the name of the
//                events part of the site).
//   roster       from the earlier pages' own headings:
//                福和會成員 / 会員 / Board Members
//   publications the earlier EN and JP About pages have no publications
//                section, so these are this site's own words.
import type { Locale } from './locale';
import type { TabTable } from './tab-strip';
import { TIMELINE_LABEL } from './about-timeline';

export const ABOUT_TABS = ['milestones', 'timeline', 'roster', 'publications'] as const;
export type AboutTab = (typeof ABOUT_TABS)[number];

/**
 * Path under the locale root. The first page keeps the bare `about/` it has
 * always had, so every existing link, and the About.html legacy stub, which
 * maps there, still lands on a real page. The timeline is one step below it.
 */
export const TAB_PATH: Record<AboutTab, string> = {
  milestones: 'about/',
  timeline: 'about/timeline/',
  roster: 'about/roster/',
  publications: 'about/publications/',
};

export const TAB_LABEL: Record<AboutTab, Record<Locale, string>> = {
  milestones: { 'zh-tw': '關於本會', ja: '本会について', en: 'About' },
  timeline: TIMELINE_LABEL,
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
