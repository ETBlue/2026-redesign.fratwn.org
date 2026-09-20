// src/lib/articles.ts
//
// Where an article lives, as a URL path.
//
// Three places need id -> path and none of them can read a content collection:
// legacy-map.ts is plain TypeScript that the tests import without an Astro
// runtime, OpinionList.astro holds only an id, and the route itself has to
// agree with both. So the list is published as JSON by
// scripts/migrate-articles.mjs, the same way migrate-legacy.mjs publishes
// legacy-aliases.json for events.
//
// TASK 4 WILL REPLACE THIS FILE. Decision 22 gives every dated page a
// `{date}-{slug}` URL, and Task 4 creates src/lib/slugs.ts with the shared
// buildPath() rule plus eventUrl()/articleUrl(). Until the owner has reviewed
// the proposed English slugs, every article's `slug` is empty and the path is
// the date alone — which is exactly what buildPath() is specified to return for
// an empty slug, so the URLs below do not change shape when Task 4 lands, they
// only gain their title half.
import articleIndex from './article-index.json';

export interface ArticleRef {
  /** The directory name, `YYYYMMDD`. The identity; it never changes. */
  id: string;
  /** `YYYY-MM-DD`. A calendar date held as a string, never a Date. */
  date: string;
  /** The title half of the URL, or '' while Task 4 is pending. */
  slug: string;
}

/** Every article, oldest first — the order migrate-articles.mjs writes. */
export const ARTICLES: ArticleRef[] = articleIndex;

const byId = new Map(ARTICLES.map((a) => [a.id, a]));

export const articleById = (id: string): ArticleRef | undefined => byId.get(id);

/**
 * The URL segment: `2021-01-21-us-policy-unchanged`, or `2021-01-21` while the
 * slug is empty.
 */
export function articleSegment(ref: ArticleRef): string {
  return ref.slug ? `${ref.date}-${ref.slug}` : ref.date;
}

/** The site-relative path, ready for getRelativeLocaleUrl(). */
export function articlePath(ref: ArticleRef): string {
  return `articles/${articleSegment(ref)}/`;
}

/** The same path from an id, or undefined when no article has that id. */
export function articlePathById(id: string): string | undefined {
  const ref = byId.get(id);
  return ref ? articlePath(ref) : undefined;
}
