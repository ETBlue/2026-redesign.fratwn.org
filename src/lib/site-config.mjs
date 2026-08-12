// src/lib/site-config.mjs
/**
 * Base URL of the S3 bucket holding the full-resolution originals.
 *
 * Read by BOTH the build (Gallery.astro, for the data-archive attribute) and
 * scripts/prepare-images.mjs (for fetching). Keep it here so a bucket move is a
 * one-line change rather than a search for every copy of the literal.
 */
export const ARCHIVE_BASE = 'https://www.fratwn.org/images';
