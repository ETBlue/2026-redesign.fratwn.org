// src/lib/opinion-load.ts
//
// The 保守觀點 cards of one locale, ready to print: picture loaded, link
// resolved. OpinionList.astro (the home page's newest four) and
// OpinionArchive.astro (the 保守觀點 page) both read this.
import { getCollection } from 'astro:content';
import { getRelativeLocaleUrl } from 'astro:i18n';
import type { Locale } from './locale';
import { loadImage } from './images';
import { publicationUrl } from './publications';
import { articlePathById } from './articles';

export async function loadOpinions(locale: Locale, limit?: number) {
  const entry = (await getCollection('opinions')).find((e) => e.id === locale);
  if (!entry) {
    throw new Error(
      `No src/content/opinions/${locale}.yaml. Run \`node scripts/extract-opinions.mjs\`.`,
    );
  }

  /**
   * Where a card's `href` field points, per kind. Only `external` is already a
   * URL; the other three are keys into this repository, because decision 18 shuts
   * the old origin down and a link to it would die on launch day.
   *
   * `pdf` and `local` both throw rather than emit a dead link: publicationUrl()
   * if the file is missing from src/assets/publications/, and the check below if
   * an article id has no directory under src/content/articles/. A broken
   * reference fails the build, where it is cheap to fix.
   */
  function resolveHref(kind: string, href: string | undefined): string | undefined {
    if (href === undefined) return undefined;
    if (kind === 'pdf') return publicationUrl(href);
    if (kind === 'local') {
      const path = articlePathById(href);
      if (!path) {
        throw new Error(
          `Opinion card points at article "${href}", which has no directory under ` +
            `src/content/articles/. Run \`node scripts/migrate-articles.mjs\`.`,
        );
      }
      return getRelativeLocaleUrl(locale, path);
    }
    // Astro does not prefix an href with the base path, so a site-relative path
    // has to be resolved here.
    if (kind === 'internal') return getRelativeLocaleUrl(locale, href);
    return href;
  }

  const items = await Promise.all(
    entry.data.items.slice(0, limit).map(async (o) => ({
      ...o,
      thumb: o.image ? await loadImage(o.image) : undefined,
      href: resolveHref(o.kind, o.href),
      // Off-site: new tab plus the same ↗ affordance the event cards use for
      // their press links. `internal` and `local` are pages of this site, so they
      // stay in the tab; `broken` is not a link at all. `pdf` is a file this site
      // serves, but it still opens in a new tab — leaving the list to open a PDF
      // viewer in place is the one thing a reader browsing 309 cards will not want.
      offsite: o.kind === 'external' || o.kind === 'pdf',
    })),
  );
  return items;
}
