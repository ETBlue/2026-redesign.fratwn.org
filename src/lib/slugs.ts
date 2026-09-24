// src/lib/slugs.ts
//
// One place that answers "what is this dated page's URL?" (decision 22).
//
// Every dated page — an event, one of the 8 statements — is served at
// `{date}-{slug}`, with the same slug in all three locales. The slug lives in
// the content file beside `date`; the directory name stays `YYYYMMDD` and
// remains the identity.
//
// The rule itself is in ./slug-rule.mjs, not here, because
// scripts/generate-slugs.mjs has to apply exactly the same rule and Node
// cannot import a .ts file. This module is the typed front door the site and
// the tests use. See the header of slug-rule.mjs.
import { MAX_SLUG_LENGTH, buildPath, dedupeSlugs, slugify } from './slug-rule.mjs';
import { VALUES_SECTION_PATH } from './values-tabs';

export { MAX_SLUG_LENGTH, buildPath, dedupeSlugs, slugify };

/**
 * A dated page, as the URL builders see it.
 *
 * `id` is the directory name (`20210121`, or `20191027-2` when two events
 * share a day). `date` is YYYY-MM-DD, always a string. `slug` is the title
 * half of the URL, empty while the owner has not reviewed it yet.
 */
export interface DatedRef {
  id: string;
  date: string;
  slug: string;
}

/**
 * The URL segment for an article: `2021-01-21-us-policy-unchanged`, or
 * `2021-01-21` while the slug is empty.
 *
 * Moved here from src/lib/articles.ts, which asked for it: the segment rule is
 * the same one events use, and two copies would drift.
 */
export function articleSegment(ref: DatedRef): string {
  return buildPath(ref.date, ref.slug);
}

/**
 * The site-relative path for an article, ready for getRelativeLocaleUrl().
 *
 * The 8 statements are leaves of 保守價值's first tab — the 保守觀點 list links
 * them — so they nest under the section since decision 31:
 * `/{locale}/conservative-values/articles/{date}-{slug}/`. The prefix is read
 * from src/lib/values-tabs.ts, not written again here.
 */
export function articlePath(ref: DatedRef): string {
  return `${VALUES_SECTION_PATH}articles/${articleSegment(ref)}/`;
}

/**
 * The URL segment for an event: `2026-05-02-digital-platform-anti-fraud-forum`,
 * or `2026-05-02` for the four pages whose slug is still open.
 */
export function eventSegment(ref: DatedRef): string {
  return buildPath(ref.date, ref.slug);
}

/**
 * The site-relative path for an event, ready for getRelativeLocaleUrl().
 *
 * Every link to an event goes through this. No component spells out
 * `events/…/` itself, so the shape of the URL is decided in one place.
 *
 * The locale prefix is NOT added here on purpose. It comes from
 * getRelativeLocaleUrl() in astro:i18n, and importing astro:i18n into this
 * module would break every test that loads it — tests/slugs.test.ts,
 * tests/articles.test.ts and tests/legacy-map.test.ts all run without an Astro
 * runtime. So this returns the path and the caller adds the locale, which is
 * the split src/lib/articles.ts already used.
 */
export function eventPath(ref: DatedRef): string {
  return `events/${eventSegment(ref)}/`;
}
