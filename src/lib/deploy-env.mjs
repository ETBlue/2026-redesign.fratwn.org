// src/lib/deploy-env.mjs
//
// Where the site is deployed, read from the environment.
//
// Plain JavaScript on purpose: astro.config.mjs, the pages and the scripts in
// scripts/ all import this one file, so they cannot disagree.
//
//   SITE_URL       The origin, for example `https://example.test`.
//                  Default: the GitHub Pages test address.
//   BASE_PATH      The folder the site lives in, for example `/` or `/sub`.
//                  Default: `/2026-redesign.fratwn.org`.
//   SITE_NOINDEX   `1` keeps search engines out: robots.txt disallows
//                  everything, every page gets a robots meta tag, and a
//                  Cloudflare build also sends an `X-Robots-Tag` header.
//                  (The 404 page has a robots meta tag on every build.)
//   DEPLOY_TARGET  `cloudflare` writes `_redirects` and `_headers`, and drops
//                  the old-address stubs that `_redirects` covers.
//
// With none of them set, the build is the GitHub Pages build.

export const DEFAULT_SITE_URL = 'https://etblue.github.io';
export const DEFAULT_BASE_PATH = '/2026-redesign.fratwn.org';

const on = (value) => /^(1|true|yes)$/i.test((value ?? '').trim());

/** The origin, with no slash at the end. */
export function siteUrl(env = process.env) {
  const raw = (env.SITE_URL ?? '').trim() || DEFAULT_SITE_URL;
  const url = new URL(raw);
  if (url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`SITE_URL must be an origin with no path, got "${raw}". Put the folder in BASE_PATH.`);
  }
  return url.origin;
}

/**
 * The base path as Astro's `base` wants it: `/` for the root, else `/sub` with
 * a slash at the start and none at the end.
 */
export function basePath(env = process.env) {
  const raw = (env.BASE_PATH ?? '').trim() || DEFAULT_BASE_PATH;
  const inner = raw.replace(/^\/+|\/+$/g, '');
  return inner ? `/${inner}` : '/';
}

/** The base path as a prefix for string joins: `''` for the root, else `/sub`. */
export function basePrefix(env = process.env) {
  const base = basePath(env);
  return base === '/' ? '' : base;
}

/** True when search engines must stay out of this build. */
export const noIndex = (env = process.env) => on(env.SITE_NOINDEX);

/** True when the build is for Cloudflare. */
export const isCloudflare = (env = process.env) =>
  (env.DEPLOY_TARGET ?? '').trim().toLowerCase() === 'cloudflare';
