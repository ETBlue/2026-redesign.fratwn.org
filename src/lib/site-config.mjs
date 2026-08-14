// src/lib/site-config.mjs
/**
 * Base URL of the S3 bucket holding the full-resolution originals.
 *
 * Read by BOTH the build (Gallery.astro, for the data-archive attribute) and
 * scripts/prepare-images.mjs (for fetching). Keep it here so a bucket move is a
 * one-line change rather than a search for every copy of the literal.
 */
export const ARCHIVE_BASE = 'https://www.fratwn.org/images';

/**
 * Origin still serving the parts of the old site the rewrite deep-links into
 * rather than copying: the 2,088 十分鐘知天下 day pages (decision 16), the
 * `2020news/Z*.html` orphans, and every PDF — the opinion cards' and the About
 * page's publications alike.
 *
 * Read by BOTH the build (Publications.astro) and the extractors, which is why
 * it lives here and not in scripts/; scripts/extract-opinions.mjs re-exports it
 * so its long-standing import path keeps working.
 *
 * It coincides with ARCHIVE_BASE's host today, but the two are not the same
 * decision: that one is where the photographic originals are kept, this one is
 * what has to stay up for the migrated links to resolve. Decision 16 says to
 * revisit this *before* any DNS change, not after.
 */
export const LEGACY_ORIGIN = 'https://www.fratwn.org';
