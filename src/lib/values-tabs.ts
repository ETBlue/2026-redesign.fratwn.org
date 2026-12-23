// src/lib/values-tabs.ts
//
// The 保守價值 submenu. It mirrors src/lib/about-tabs.ts: each item is a page
// of its own, and the current one is marked with aria-current.
//
// The four pages:
//
//   values        conservative-values/                the section's first
//                                                     page: the table with the
//                                                     six points and the text
//                                                     about the values
//   opinions      conservative-values/opinions/       the 保守觀點 list, in
//                                                     groups by year
//   leftOrRight   conservative-values/left-or-right/  the quiz
//                                                     你是左派還是右派？大測驗
//   dailyNews     conservative-values/daily-news/     the 十分鐘知天下 archive
//
// **The paths nest**, as 關於本會's do: every path of the section starts with
// `conservative-values/`, so the header finds the section by its own prefix
// rule. The redirects from the old site's addresses (`Conserve*`,
// `LeftorRight.html`, `DailyNews*.html`, the day pages) are built from these
// paths by src/lib/legacy-map.ts.
//
// **Label and page title.** 保守價值 and 保守觀點 are each the label of their
// tab and the title of their page. The quiz page's heading is the long
// 你是左派還是右派？大測驗; 左右大測驗 is the short form that fits a tab.
//
// Wording:
//
//   values        the section's own name (VALUES_SECTION_LABEL).
//   opinions      福和會's own heading over that list on the legacy pages —
//                 `div.comming` in legacy/Conserve.html and
//                 legacy/ConserveJP.html, `p.comming` in legacy/ConserveEN.html.
//   leftOrRight   The old site gave this page no text label at all —
//                 Conserve.html linked to it with an image, LeftorRight.svg,
//                 alt text "Left or Right?".
//   dailyNews     十分鐘知天下 in all three locales, the same way
//                 DailyNewsDay.astro and Publications.astro leave the
//                 organisation's own names untranslated.
import type { Locale } from './locale';
import type { TabTable } from './tab-strip';

export const VALUES_TABS = ['values', 'opinions', 'leftOrRight', 'dailyNews'] as const;
export type ValuesTab = (typeof VALUES_TABS)[number];

/**
 * The section's own path, and the prefix of every page inside it.
 *
 * One place spells it. src/lib/daily-news.ts and src/lib/slugs.ts build
 * `conservative-values/daily-news/…` and `conservative-values/articles/…` from
 * it, so the section cannot be moved in one file and left behind in another.
 */
export const VALUES_SECTION_PATH = 'conservative-values/';

/**
 * Path under the locale root. All four nest under the section's own path, so `conservative-values/` is both the landing page and the
 * prefix every other page of the section shares.
 */
export const VALUES_TAB_PATH: Record<ValuesTab, string> = {
  values: VALUES_SECTION_PATH,
  opinions: `${VALUES_SECTION_PATH}opinions/`,
  leftOrRight: `${VALUES_SECTION_PATH}left-or-right/`,
  dailyNews: `${VALUES_SECTION_PATH}daily-news/`,
};

/**
 * The section's own name. It is the submenu's accessible name, the header's
 * label for the section, and the label, the `h1` and the `<title>` of the
 * section's first page, `conservative-values/`.
 */
export const VALUES_SECTION_LABEL: Record<Locale, string> = {
  'zh-tw': '保守價值',
  ja: '保守的価値',
  en: 'Values',
};

export const VALUES_TAB_LABEL: Record<ValuesTab, Record<Locale, string>> = {
  values: VALUES_SECTION_LABEL,
  opinions: { 'zh-tw': '保守觀點', ja: '保守観点', en: 'FRA Points of View' },
  leftOrRight: { 'zh-tw': '左右大測驗', ja: '左右診断テスト', en: 'Left or Right?' },
  dailyNews: { 'zh-tw': '十分鐘知天下', ja: '十分鐘知天下', en: '十分鐘知天下' },
};

export const VALUES_TAB_TABLE: TabTable<ValuesTab> = {
  tabs: VALUES_TABS,
  path: VALUES_TAB_PATH,
  label: VALUES_TAB_LABEL,
  sectionLabel: VALUES_SECTION_LABEL,
};
