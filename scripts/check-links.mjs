// scripts/check-links.mjs
//
// Checks a built site for links that go nowhere, under any base path.
//
//   node scripts/check-links.mjs [dir]        default dir: dist
//
// Run it with the same SITE_URL, BASE_PATH, SITE_NOINDEX and DEPLOY_TARGET the
// build had. It reads every .html, .css and .xml file in the folder and checks:
//
//   - every internal `href`, `src`, `srcset`, `poster`, CSS `url()` and
//     `<meta http-equiv="refresh">` target is a file in the folder;
//   - every internal link starts with the base path;
//   - every canonical, `og:url`, `og:image`, `hreflang` and sitemap URL starts
//     with the site address and is a file in the folder;
//   - no file names the default test address when the build is for another one;
//   - robots.txt, the robots meta tag, `_headers` and `_redirects` match the
//     environment;
//   - `404.html` is there, has a robots noindex meta tag on every build, has
//     no canonical link, and is in no sitemap.
//
// It prints a summary and exits with 1 when something is wrong.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Parser } from 'htmlparser2';
import {
  DEFAULT_BASE_PATH, DEFAULT_SITE_URL, basePrefix, isCloudflare, noIndex, siteUrl,
} from '../src/lib/deploy-env.mjs';

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

const URL_ATTRS = new Set(['href', 'src', 'poster', 'data-src']);
const ABSOLUTE_LINKS = new Set(['canonical', 'alternate']);
const ABSOLUTE_METAS = new Set(['og:url', 'og:image', 'twitter:image']);

/**
 * Check the built site in `dir`. Returns the faults and a few counts.
 * `env` is read the same way the build reads it.
 */
export function checkLinks(dir, env = process.env) {
  const root = resolve(dir);
  const site = siteUrl(env);
  const prefix = basePrefix(env);
  const files = walk(root);
  const rel = (file) => file.slice(root.length);
  const faults = [];
  const fault = (file, message) => faults.push(`${rel(file) || '/'}: ${message}`);
  const counts = { files: files.length, pages: 0, internal: 0, absolute: 0, sitemap: 0 };

  const known = new Map();
  /** Is this URL path, base included, a file of the site? */
  const served = (path) => {
    if (known.has(path)) return known.get(path);
    let ok = false;
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      let decoded;
      try { decoded = decodeURIComponent(path.slice(prefix.length)); } catch { decoded = undefined; }
      if (decoded !== undefined && !decoded.includes('..')) {
        const file = join(root, decoded);
        ok = decoded.endsWith('/') || decoded === ''
          ? existsSync(join(file, 'index.html'))
          : existsSync(file) && statSync(file).isFile();
      }
    }
    known.set(path, ok);
    return ok;
  };

  /** An internal reference found in `file`, as written. */
  const internal = (file, raw, pageUrl) => {
    const value = raw.trim();
    // `%23` is an encoded `#`: a fragment inside an inline SVG in a data: URL.
    if (!value || /^(#|%23|data:|mailto:|tel:|javascript:|blob:)/i.test(value)) return;
    if (/^([a-z][a-z0-9+.-]*:)?\/\//i.test(value)) {
      // Another site is not checked. This site, written in full, is.
      if (value.startsWith(`${site}/`) || value === site) absolute(file, value, 'link');
      return;
    }
    counts.internal += 1;
    const path = new URL(value, pageUrl).pathname;
    if (!served(path)) fault(file, `no file for ${value}`);
  };

  /** A URL that must be written in full and be on this site. */
  const absolute = (file, value, what) => {
    counts.absolute += 1;
    if (value !== site && !value.startsWith(`${site}${prefix}/`)) {
      fault(file, `${what} is not under ${site}${prefix}/: ${value}`);
      return;
    }
    if (!served(new URL(value).pathname)) fault(file, `${what} has no file: ${value}`);
  };

  const cssUrls = (file, css, pageUrl) => {
    for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) internal(file, m[2], pageUrl);
  };

  const stale = site !== DEFAULT_SITE_URL || (prefix || '/') !== DEFAULT_BASE_PATH
    ? [DEFAULT_BASE_PATH.slice(1), new URL(DEFAULT_SITE_URL).host]
    : [];

  for (const file of files) {
    if (!/\.(html|css|xml|txt|js|mjs|json|svg|webmanifest)$/.test(file) && !/\/_(redirects|headers)$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const word of stale) if (text.includes(word)) fault(file, `names the default test address (${word})`);
    const pageUrl = new URL(`${site}${prefix}${rel(file).replace(/\/index\.html$/, '/')}`);
    // The page for an unknown address. It is shown at any address, so its
    // rules differ from a page's.
    const notFound = rel(file) === '/404.html';

    if (file.endsWith('.css')) cssUrls(file, text, pageUrl);

    if (file.endsWith('.xml')) {
      for (const m of text.matchAll(/<(?:loc)>([^<]+)<\/loc>|href="([^"]+)"/g)) {
        counts.sitemap += 1;
        const url = (m[1] ?? m[2]).replace(/&amp;/g, '&');
        absolute(file, url, 'sitemap URL');
        if (/\/404(\.html|\/)?$/.test(url)) fault(file, `the sitemap lists the 404 page: ${url}`);
      }
    }

    if (!file.endsWith('.html')) continue;
    counts.pages += 1;
    let robots = false;
    let inStyle = false;
    let style = '';
    const parser = new Parser({
      onopentag(name, attrs) {
        if (name === 'style') { inStyle = true; style = ''; }
        if (name === 'meta') {
          if ((attrs.name ?? '').toLowerCase() === 'robots' && /noindex/.test(attrs.content ?? '')) robots = true;
          if (ABSOLUTE_METAS.has(attrs.property ?? attrs.name)) absolute(file, attrs.content ?? '', attrs.property ?? attrs.name);
          if ((attrs['http-equiv'] ?? '').toLowerCase() === 'refresh') {
            const target = /url=(.*)$/i.exec(attrs.content ?? '');
            if (target) internal(file, target[1], pageUrl);
            else fault(file, 'meta refresh has no url');
          }
        }
        if (name === 'link' && ABSOLUTE_LINKS.has(attrs.rel)) {
          if (notFound) fault(file, `the 404 page has a rel=${attrs.rel} link`);
          absolute(file, attrs.href ?? '', `rel=${attrs.rel}`);
          return;
        }
        for (const [attr, value] of Object.entries(attrs)) {
          // The 404 page is shown at any depth, so a relative link breaks.
          if (notFound && (attr === 'href' || attr === 'src') && !/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(value.trim())) {
            fault(file, `the 404 page has a relative link: ${value}`);
          }
          if (URL_ATTRS.has(attr)) internal(file, value, pageUrl);
          else if (attr === 'srcset' || attr === 'imagesrcset') {
            for (const part of value.split(',')) internal(file, part.trim().split(/\s+/)[0], pageUrl);
          } else if (attr === 'style') cssUrls(file, value, pageUrl);
        }
      },
      ontext(chunk) { if (inStyle) style += chunk; },
      onclosetag(name) {
        if (name === 'style') { inStyle = false; cssUrls(file, style, pageUrl); }
      },
    });
    parser.write(text);
    parser.end();
    if (notFound) {
      if (!robots) fault(file, 'has no robots noindex meta tag');
    } else if (robots !== noIndex(env)) {
      fault(file, noIndex(env) ? 'has no robots noindex meta tag' : 'has a robots noindex meta tag');
    }
  }

  // robots.txt and the Cloudflare files.
  const read = (name) => (existsSync(join(root, name)) ? readFileSync(join(root, name), 'utf8') : undefined);
  const robotsTxt = read('robots.txt');
  if (robotsTxt === undefined) faults.push('/robots.txt: missing');
  else if (noIndex(env)) {
    if (!/^Disallow: \/$/m.test(robotsTxt)) faults.push('/robots.txt: does not disallow everything');
    if (/sitemap/i.test(robotsTxt)) faults.push('/robots.txt: names a sitemap');
  } else {
    const named = /^Sitemap: (.+)$/m.exec(robotsTxt);
    if (!named) faults.push('/robots.txt: names no sitemap');
    else absolute(join(root, 'robots.txt'), named[1], 'sitemap');
  }

  if (!existsSync(join(root, '404.html'))) faults.push('/404.html: missing');

  const redirects = read('_redirects');
  const headers = read('_headers');
  if (isCloudflare(env)) {
    if (redirects === undefined) faults.push('/_redirects: missing');
    if (noIndex(env) && !/X-Robots-Tag: noindex/.test(headers ?? '')) faults.push('/_headers: no X-Robots-Tag');
    if (!noIndex(env) && headers !== undefined) faults.push('/_headers: present without SITE_NOINDEX');
    const rules = (redirects ?? '').split('\n').filter((l) => l && !l.startsWith('#'));
    counts.redirects = rules.length;
    for (const rule of rules) {
      const [source, target, status] = rule.split(/\s+/);
      if (status !== '301') faults.push(`/_redirects: not a 301: ${rule}`);
      // A pattern rule is right when at least one day of its month is a page.
      const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
      const targets = (target ?? '').includes(':day') ? days.map((d) => target.replace(':day', d)) : [target ?? ''];
      if (!targets.some(served)) faults.push(`/_redirects: no file for target ${target}`);
      if (!source.includes(':') && existsSync(join(root, source.slice(prefix.length)))) {
        faults.push(`/_redirects: a stub was also built for ${source}`);
      }
    }
  } else {
    if (redirects !== undefined) faults.push('/_redirects: present in a build that is not for Cloudflare');
    if (headers !== undefined) faults.push('/_headers: present in a build that is not for Cloudflare');
  }

  return { faults, counts };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dir = process.argv[2] ?? 'dist';
  if (!existsSync(dir)) {
    console.error(`check-links: ${dir} does not exist. Build the site first.`);
    process.exit(1);
  }
  const { faults, counts } = checkLinks(dir);
  console.log(`check-links: ${dir} as ${siteUrl()}${basePrefix()}/`);
  console.log(`  ${counts.files} files, ${counts.pages} pages, ${counts.internal} internal links, ` +
    `${counts.absolute} full URLs, ${counts.sitemap} sitemap URLs` +
    (counts.redirects === undefined ? '' : `, ${counts.redirects} redirect rules`));
  if (faults.length) {
    console.error(`  ${faults.length} faults. The first 30:`);
    for (const f of faults.slice(0, 30)) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log('  no faults');
}
