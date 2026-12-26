// integrations/build-info.mjs
//
// Writes `build-info.json` into the output folder at the end of a build.
//
// The file records the address the site was built for. The tests that read
// dist/ take the address from it (tests/built-site.ts), so `npm test` gives
// the same result for any build, with or without the environment variables.
//
// The file is uploaded with the site. It holds nothing private: the same
// address is in the canonical link of every page.
import { existsSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { basePath, isCloudflare, noIndex, siteUrl } from '../src/lib/deploy-env.mjs';

export const BUILD_INFO_FILE = 'build-info.json';

/** What the file holds, from the same variables the build reads. */
export const buildInfo = (env = process.env) => ({
  site: siteUrl(env),
  base: basePath(env),
  noIndex: noIndex(env),
  cloudflare: isCloudflare(env),
});

/**
 * What a built folder says about itself. A folder with no file (built before
 * the file existed, or not built) answers with the environment variables.
 */
export function readBuildInfo(dir = 'dist', env = process.env) {
  const file = `${dir.replace(/\/$/, '')}/${BUILD_INFO_FILE}`;
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : buildInfo(env);
}

export default function buildInfoFile() {
  return {
    name: 'build-info',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        await writeFile(new URL(BUILD_INFO_FILE, dir), `${JSON.stringify(buildInfo(), null, 2)}\n`);
      },
    },
  };
}
