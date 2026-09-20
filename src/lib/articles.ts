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
// TASK 4, STEP 1 HAS LANDED. The segment rule now lives in src/lib/slugs.ts,
// which both events and articles share, and this file keeps only the id -> ref
// index that slugs.ts has no way to know about. articleSegment() and
// articlePath() are re-exported so the existing import paths keep working.
// Until the owner has reviewed the proposed English slugs, every article's
// `slug` is empty and the path is the date alone — which is what buildPath()
// returns for an empty slug, so these URLs do not change shape when the slugs
// are filled in, they only gain their title half.
import articleIndex from './article-index.json';
import { articlePath, articleSegment, type DatedRef } from './slugs';

export { articlePath, articleSegment };

/**
 * An article, as the URL builders see it. The same shape slugs.ts works on:
 * the directory name as the identity, the date, and the title half of the URL.
 */
export type ArticleRef = DatedRef;

/** Every article, oldest first — the order migrate-articles.mjs writes. */
export const ARTICLES: ArticleRef[] = articleIndex;

const byId = new Map(ARTICLES.map((a) => [a.id, a]));

export const articleById = (id: string): ArticleRef | undefined => byId.get(id);

/** The article's path from its id, or undefined when no article has that id. */
export function articlePathById(id: string): string | undefined {
  const ref = byId.get(id);
  return ref ? articlePath(ref) : undefined;
}
