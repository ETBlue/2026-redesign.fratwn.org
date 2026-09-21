// src/lib/site-config.mjs
/**
 * Base URL of the S3 bucket holding the full-resolution originals.
 *
 * **The build no longer reads this.** Its only caller is
 * scripts/prepare-images.mjs, which fetches an original once and writes the
 * 1600 px derivative into src/images/. No page links it any more: decision 23
 * removed the gallery's data-archive attribute, because the bucket is shut down
 * together with the old site.
 *
 * It stays here while the bucket is alive, so the derivatives can be rebuilt
 * from the originals. Once the bucket is gone, this constant and the fetch in
 * prepare-images.mjs are both dead and can go. The originals themselves are the
 * NPO's to back up — see docs/open-questions.md Q4.
 */
export const ARCHIVE_BASE = 'https://www.fratwn.org/images';

// LEGACY_ORIGIN was removed in Task 9. Every part of the old site the rewrite
// used to deep-link — the 2,088 十分鐘知天下 day pages, the 2020news/Z*.html
// statements, the publication PDFs — is served by this repository now
// (decisions 18, 19 and 21), so nothing needs the old origin at build time.
