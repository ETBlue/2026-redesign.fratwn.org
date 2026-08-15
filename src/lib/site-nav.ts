// src/lib/site-nav.ts
//
// The four section links in the site header, and the rule that decides which of
// them is the section you are currently in.
//
// The table lives here rather than in SiteHeader.astro for the same reason
// about-tabs.ts and year-nav.ts exist: the header renders it twice — the wide
// row and the narrow <details> disclosure — and the current-section rule has
// cases (a sub-tab, a year archive, a page in no section at all) that are worth
// testing without building the site. The component still maps one array over
// both copies, so the two cannot drift.
import type { Locale } from './locale';

export interface NavItem {
  /** Path under the locale root, always with its trailing slash — see below. */
  href: string;
  label: string;
}

export const SITE_NAV: Record<Locale, readonly NavItem[]> = {
  'zh-tw': [
    { href: 'conservative-values/', label: '保守價值' },
    { href: 'domestic/', label: '國內活動' },
    { href: 'international/', label: '國際交流' },
    { href: 'about/', label: '關於本會' },
  ],
  ja: [
    { href: 'conservative-values/', label: '保守的価値' },
    { href: 'domestic/', label: '国内活動' },
    { href: 'international/', label: '国際交流' },
    { href: 'about/', label: '当会について' },
  ],
  en: [
    { href: 'conservative-values/', label: 'Values' },
    { href: 'domestic/', label: 'Domestic' },
    { href: 'international/', label: 'International' },
    { href: 'about/', label: 'About' },
  ],
};

/**
 * Is `path` — the current page's path under the locale root, as every route
 * passes it to BaseLayout — inside the section that `href` opens?
 *
 * A prefix match, not equality. `about/roster/` and `domestic/2023/` are pages
 * *in* 關於本會 and 國內活動, and a header that only lit up on the section's own
 * landing page would go blank the moment you followed a tab or a year.
 *
 * Two things keep the prefix from being over-eager, which is the whole risk
 * here — a match that fires on everything marks every item on every page:
 *
 *   - An empty href never matches. `''` is a prefix of every string, so the home
 *     link — which is the logo, not a nav item, but might not always be — would
 *     otherwise be the current section everywhere.
 *   - The prefix is compared with its trailing slash, so it can only match at a
 *     whole path segment. `domestic/` does not match a future `domestic-news/`.
 *
 * Pages that belong to no nav item match nothing at all, and that is correct:
 * `forum/` and `daily-news/` have no entry in the nav, and `events/20260502/`
 * cannot know from its path whether it is a 國內活動 or a 國際交流 event.
 */
export function isCurrentSection(path: string, href: string): boolean {
  if (href === '') return false;
  if (path === href) return true;
  const root = href.endsWith('/') ? href : `${href}/`;
  return path.startsWith(root);
}
