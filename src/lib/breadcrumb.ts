// src/lib/breadcrumb.ts
//
// The trail of links at the top of every page below the top level:
//
//   首頁 › 國內活動 › 2023 › 福和會2023國安論壇
//   首頁 › 保守價值 › 十分鐘知天下 › 2026 › 2026年8月10日
//   首頁 › 關於本會 › 福和會成員
//
// Since decision 31 the trail matches the URL segment for segment in every
// section: `conservative-values/daily-news/2026/` reads 首頁 › 保守價值 ›
// 十分鐘知天下 › 2026, one crumb per segment.
//
// **No label is written twice.** A crumb that points at a path the navigation
// already knows takes its text from that table — SITE_NAV in ./site-nav.ts,
// ABOUT_TAB_TABLE in ./about-tabs.ts, VALUES_TAB_TABLE in ./values-tabs.ts. Ask
// for a path no table knows and buildBreadcrumb() throws, so a second copy of
// 國內活動 cannot quietly appear here and then drift from the header's.
//
// Only the crumbs no table can know carry their own text: a year number, a
// formatted date, and the page's own title.
//
// This module returns data, not markup. src/components/Breadcrumb.astro renders
// what it returns and decides nothing itself, the same split site-nav.ts and
// about-tabs.ts already use. The locale prefix is added by the component
// through getRelativeLocaleUrl(); importing astro:i18n here would break every
// test that loads this file without an Astro runtime.
import { formatEventDate, type Locale } from './locale';
import { SITE_NAV } from './site-nav';
import { ABOUT_TAB_TABLE, type AboutTab } from './about-tabs';
import { VALUES_TAB_TABLE, VALUES_TAB_PATH, type ValuesTab } from './values-tabs';
import { DAILY_NEWS_PATH, yearPath as dailyNewsYearPath } from './daily-news';
import type { TabTable } from './tab-strip';

export interface Crumb {
  /**
   * Path under the locale root, with its trailing slash. Absent on the last
   * crumb, which is the page you are on: it renders as plain text, not a link.
   */
  path?: string;
  label: string;
}

/** The home page's own crumb. The site header spells it with the logo only. */
export const HOME_LABEL: Record<Locale, string> = {
  'zh-tw': '首頁',
  ja: 'ホーム',
  en: 'Home',
};

/** The accessible name of the trail itself, so it is not just "navigation". */
export const BREADCRUMB_LABEL: Record<Locale, string> = {
  'zh-tw': '目前位置',
  ja: '現在位置',
  en: 'Breadcrumb',
};

/**
 * The tab tables, searched after SITE_NAV.
 *
 * Order matters for exactly one path. `about/` is both the 關於本會 nav item and
 * the 大事紀 tab, and in a breadcrumb it is the section — the trail walks down
 * from the home page through the sections, so the section's name is the right
 * word there. SITE_NAV is therefore consulted first.
 */
const TAB_TABLES: readonly TabTable[] = [ABOUT_TAB_TABLE, VALUES_TAB_TABLE];

/** The label the navigation already gives this path, or undefined. */
export function pathLabel(path: string, locale: Locale): string | undefined {
  const item = SITE_NAV[locale].find((i) => i.href === path);
  if (item) return item.label;
  for (const table of TAB_TABLES) {
    const tab = table.tabs.find((t) => table.path[t] === path);
    if (tab) return table.label[tab][locale];
  }
  return undefined;
}

/**
 * One step of a trail.
 *
 * A bare string is a path the navigation knows, and its label is looked up. An
 * object carries text no table can supply — a year, a date, a page title — and
 * a path only when that text is a link.
 */
export type Step = string | { path?: string; label: string };

/**
 * The home crumb, then one crumb per step, with the last one stripped of its
 * link because it is the page you are already on.
 *
 * Throws on a path no navigation table knows. That is the point of the module:
 * the failure is a build error rather than a label that reads right today and
 * drifts from the header next time somebody edits one of the two.
 */
export function buildBreadcrumb(locale: Locale, trail: readonly Step[]): Crumb[] {
  const crumbs: Crumb[] = [{ path: '', label: HOME_LABEL[locale] }];

  for (const step of trail) {
    if (typeof step === 'string') {
      const label = pathLabel(step, locale);
      if (label === undefined) {
        throw new Error(
          `No navigation table has a label for "${step}". Add the path to ` +
            'src/lib/site-nav.ts, about-tabs.ts or values-tabs.ts rather than ' +
            'writing the label into the breadcrumb.',
        );
      }
      crumbs.push({ path: step, label });
    } else {
      crumbs.push({ path: step.path, label: step.label });
    }
  }

  const last = crumbs[crumbs.length - 1];
  crumbs[crumbs.length - 1] = { label: last.label };
  return crumbs;
}

/** The two event sections, as the nav spells their paths. */
export const EVENT_SECTIONS = ['domestic', 'international'] as const;
export type EventSection = (typeof EVENT_SECTIONS)[number];

/** The nav href an event section owns: `domestic/`, `international/`. */
export function sectionPath(section: string): string {
  return `${section}/`;
}

/**
 * 首頁 › 國內活動 › 2023, plus the event's own title on an event page.
 *
 * `newest` is true for the year a section serves at `<section>/` rather than at
 * `<section>/<year>/` — src/pages/[locale]/[section]/[year].astro skips that
 * year, so its crumb has to link one level up. The year crumb is still printed:
 * dropping it would make the newest year's events read one level shallower than
 * every other year's, for no reason a reader can see.
 */
export function eventBreadcrumb(
  locale: Locale,
  opts: { section: string; year: string; newest: boolean; title?: string },
): Crumb[] {
  const trail: Step[] = [
    sectionPath(opts.section),
    {
      path: opts.newest ? sectionPath(opts.section) : `${opts.section}/${opts.year}/`,
      label: opts.year,
    },
  ];
  if (opts.title !== undefined) trail.push({ label: opts.title });
  return buildBreadcrumb(locale, trail);
}

/**
 * 首頁 › 關於本會 › 福和會成員.
 *
 * The first tab is `about/` itself, the section's own page, so its trail is
 * 首頁 › 關於本會. Other top-level pages carry no breadcrumb; this one does,
 * so the head band stands at the same height on all three tabs.
 */
export function aboutBreadcrumb(locale: Locale, tab: AboutTab): Crumb[] {
  const path = ABOUT_TAB_TABLE.path[tab];
  return buildBreadcrumb(locale, path === 'about/' ? ['about/'] : ['about/', path]);
}

/**
 * 首頁 › 保守價值 › 左右大測驗.
 *
 * The `values` tab is not given one, for the same reason 大事紀 is not: its path
 * is the section's own landing page.
 */
export function valuesBreadcrumb(locale: Locale, tab: ValuesTab): Crumb[] {
  return buildBreadcrumb(locale, ['conservative-values/', VALUES_TAB_PATH[tab]]);
}

/**
 * 首頁 › 保守價值 › 十分鐘知天下, plus the year, plus the day.
 *
 * `year` is absent on the archive's own page. `newest` follows the same rule as
 * an event section's: the newest year is served at
 * `conservative-values/daily-news/` itself.
 */
export function dailyNewsBreadcrumb(
  locale: Locale,
  opts: { year?: string; newest?: boolean; date?: string } = {},
): Crumb[] {
  const trail: Step[] = ['conservative-values/', DAILY_NEWS_PATH];
  if (opts.year !== undefined) {
    trail.push({
      path: opts.newest ? DAILY_NEWS_PATH : dailyNewsYearPath(opts.year),
      label: opts.year,
    });
  }
  if (opts.date !== undefined) trail.push({ label: formatEventDate(opts.date, locale) });
  return buildBreadcrumb(locale, trail);
}

/**
 * 首頁 › 保守價值 › the statement's title.
 *
 * An article is a leaf of the section's first tab — the 保守觀點 list that links
 * to it is on the conservative-values page — so there is no tab crumb between
 * the section and the article, and the page's tab strip marks 保守價值 for the
 * same reason. Its URL says the same thing:
 * `conservative-values/articles/{date}-{slug}/` (decision 31).
 */
export function articleBreadcrumb(locale: Locale, title: string): Crumb[] {
  return buildBreadcrumb(locale, ['conservative-values/', { label: title }]);
}
