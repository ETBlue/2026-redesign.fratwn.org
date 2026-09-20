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

/** The site-relative path for an article, ready for getRelativeLocaleUrl(). */
export function articlePath(ref: DatedRef): string {
  return `articles/${articleSegment(ref)}/`;
}
