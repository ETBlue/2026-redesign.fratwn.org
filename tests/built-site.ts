// tests/built-site.ts
//
// The address the site in dist/ was built for.
//
// The build writes dist/build-info.json (integrations/build-info.mjs). The
// tests that read dist/ take the site address and the base path from that
// file, so they hold for every build: the default one, a build at the root of
// a domain, and the launch build.
//
// With no file (no dist/, or a dist/ from before the file existed) the values
// come from the environment variables, the same way the build reads them.
import { fileURLToPath } from 'node:url';
import { readBuildInfo } from '../integrations/build-info.mjs';

export interface BuiltSite {
  /** The origin, with no slash at the end, for example `https://example.test`. */
  site: string;
  /** Astro's `base`: `/` for the root, else `/sub`. */
  base: string;
  /** The base path as a prefix for string joins: `''` for the root, else `/sub`. */
  prefix: string;
  /** True when the build keeps search engines out. */
  noIndex: boolean;
  /** True when the build is for Cloudflare. */
  cloudflare: boolean;
}

export function readBuiltSite(distDir = fileURLToPath(new URL('../dist/', import.meta.url))): BuiltSite {
  const info = readBuildInfo(distDir) as Omit<BuiltSite, 'prefix'>;
  return { ...info, prefix: info.base === '/' ? '' : info.base };
}

export const BUILT: BuiltSite = readBuiltSite();

/** A string as a pattern that matches exactly that string. */
export const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
