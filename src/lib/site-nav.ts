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
 * Extra paths a section owns, keyed by the nav item's own href.
 *
 * 保守價值 is the only section whose pages do not all live under its own path.
 * Three of its four kinds of page sit at the top level instead:
 *
 *   left-or-right/   the quiz 你是左派還是右派？大測驗 (decision 23)
 *   daily-news/      the 十分鐘知天下 archive and its 2,087 day pages
 *   articles/        the 保守觀點 statements (decision 21)
 *
 * They were left there on purpose (spec §10.2): moving them under
 * `conservative-values/` would buy nothing a reader notices and would cost a
 * second round of redirects. The price is this table — without it the header
 * goes blank on 6,000-odd pages that are plainly inside 保守價值.
 *
 * One table for all three locales, because the paths are locale-relative and
 * the three navs already share every href. A per-locale copy could drift.
 *
 * Every entry must keep the invariant the tests pin: no path may match two nav
 * items. `articles/` here and `about/` in the nav cannot collide, because both
 * sides are matched at a segment boundary.
 */
export const SECTION_PATHS: Record<string, readonly string[]> = {
  'conservative-values/': ['left-or-right/', 'daily-news/', 'articles/'],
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
 * A section may also own paths that do not start with its own href — see
 * SECTION_PATHS above. Those are matched by the same segment-boundary prefix
 * rule, so nothing about the risk above changes.
 *
 * Pages that belong to no nav item match nothing at all, unless they say which
 * section they are in. `events/2026-05-02-.../` cannot know from its path
 * whether it is a 國內活動 or a 國際交流 event — the section is in its
 * event.yaml. That is what `section` is for: the event route reads
 * `event.data.section`, hands the layout `domestic/` or `international/`, and
 * the header marks that item.
 *
 * A stated section wins outright; the path is not consulted at all. It is the
 * page telling the header something the path cannot say, so letting the path
 * add a second mark would only give the header two current items. An unknown
 * string marks nothing, rather than marking everything.
 */
export function isCurrentSection(path: string, href: string, section?: string): boolean {
  if (href === '') return false;
  if (section !== undefined && section !== '') return href === section;
  return [href, ...(SECTION_PATHS[href] ?? [])].some((root) => isUnder(path, root));
}

/** The prefix rule itself: equal, or under `root` at a whole segment boundary. */
function isUnder(path: string, root: string): boolean {
  if (path === root) return true;
  return path.startsWith(root.endsWith('/') ? root : `${root}/`);
}
