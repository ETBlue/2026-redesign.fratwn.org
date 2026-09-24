// src/lib/values-tabs.ts
//
// The 保守價值 tab strip, the second strip on the site. It mirrors
// src/lib/about-tabs.ts: three routes, three links, the current one flagged
// with aria-current. See that file for why a strip is navigation here and not a
// panel switcher — the site ships no client-side JavaScript.
//
// The three tabs:
//
//   values        conservative-values/   the 保守觀點 list — 424 opinion cards,
//                                        with the 全球保守政黨與組織 prose in the
//                                        hero above the strip
//   leftOrRight   left-or-right/         the quiz 你是左派還是右派？大測驗
//   dailyNews     daily-news/            the 十分鐘知天下 archive
//
// Each of the three has its own hero above the strip, and the hero holds that
// page's own h1 (src/components/ValuesHero.astro, owner decisions 30 and 31).
// The section's own name, its slogan and its six value bullets are on the first
// of the three only: the header and the breadcrumb already say which section you
// are in, so a section introduces itself once.
//
// **The paths do not nest.** `left-or-right/` and `daily-news/` stay where they
// are rather than moving under `conservative-values/` (spec §10.2): nesting
// would buy nothing a reader notices and would cost a second round of
// redirects. Because of that the header cannot find this section by a path
// prefix, so SECTION_PATHS in src/lib/site-nav.ts lists these paths explicitly.
//
// **The labels are not the page headings**, and this is where this table
// differs from about-tabs.ts. The quiz page's heading is the long
// 你是左派還是右派？大測驗; 左右大測驗 is the short form that fits a tab
// (decision 23). The other two tabs do match their page's own title.
//
// Wording:
//
//   values        福和會's own heading over that list on the legacy pages —
//                 `div.comming` in legacy/Conserve.html and
//                 legacy/ConserveJP.html, `p.comming` in legacy/ConserveEN.html.
//                 Until decision 30 this tab was labelled 保守價值, the section's
//                 name, which the header, the breadcrumb and now the hero all
//                 say as well; the tab said it a fourth time and told a reader
//                 nothing about the page it opens. The label is deliberately
//                 NOT VALUES_SECTION_LABEL any more.
//   leftOrRight   owner decision, 2026-09-21. The old site gave this page no
//                 text label at all — Conserve.html linked to it with an image,
//                 LeftorRight.svg, alt text "Left or Right?".
//   dailyNews     十分鐘知天下 in all three locales, the same way
//                 DailyNewsDay.astro and Publications.astro leave the
//                 organisation's own Chinese names untranslated.
import type { Locale } from './locale';
import type { TabTable } from './tab-strip';

export const VALUES_TABS = ['values', 'leftOrRight', 'dailyNews'] as const;
export type ValuesTab = (typeof VALUES_TABS)[number];

export const VALUES_TAB_PATH: Record<ValuesTab, string> = {
  values: 'conservative-values/',
  leftOrRight: 'left-or-right/',
  dailyNews: 'daily-news/',
};

export const VALUES_TAB_LABEL: Record<ValuesTab, Record<Locale, string>> = {
  values: { 'zh-tw': '保守觀點', ja: '保守観点', en: 'FRA Points of View' },
  leftOrRight: { 'zh-tw': '左右大測驗', ja: '左右診断テスト', en: 'Left or Right?' },
  dailyNews: { 'zh-tw': '十分鐘知天下', ja: '十分鐘知天下', en: '十分鐘知天下' },
};

/**
 * The section's own name. It is the strip's accessible name, the header's label
 * for the section, and the `h1` of the section's landing page,
 * `conservative-values/` (decision 31). It is deliberately not that page's
 * `<title>`, which says 保守觀點 — the list the page holds.
 */
export const VALUES_SECTION_LABEL: Record<Locale, string> = {
  'zh-tw': '保守價值',
  ja: '保守的価値',
  en: 'Values',
};

export const VALUES_TAB_TABLE: TabTable<ValuesTab> = {
  tabs: VALUES_TABS,
  path: VALUES_TAB_PATH,
  label: VALUES_TAB_LABEL,
  sectionLabel: VALUES_SECTION_LABEL,
};
