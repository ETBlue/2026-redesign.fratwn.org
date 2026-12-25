import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, it, expect } from 'vitest';
import { checkLinks } from '../scripts/check-links.mjs';

const made: string[] = [];
afterAll(() => { for (const dir of made) rmSync(dir, { recursive: true, force: true }); });

/** Write a small built site into a temp folder and return its path. */
function site(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-links-'));
  made.push(dir);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

const page = (head: string, body: string) => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
const ROOT = { SITE_URL: 'https://example.test', BASE_PATH: '/' };
const robots = 'User-agent: *\nAllow: /\n\nSitemap: https://example.test/sitemap-index.xml\n';

describe('checkLinks', () => {
  it('passes a correct root build', () => {
    const dir = site({
      'robots.txt': robots,
      'sitemap-index.xml': '<sitemapindex><sitemap><loc>https://example.test/en/</loc></sitemap></sitemapindex>',
      'en/index.html': page('<link rel="canonical" href="https://example.test/en/"><link rel="stylesheet" href="/a.css">',
        '<a href="/en/">home</a><a href="#top">top</a><a href="https://elsewhere.test/x">out</a><img src="/p.png" srcset="/p.png 1x, /p.png 2x">'),
      'a.css': 'body{background:url(/p.png)}',
      'p.png': 'x',
    });
    expect(checkLinks(dir, ROOT).faults).toEqual([]);
  });

  it('finds a link with no file, and a link that keeps the default base path', () => {
    const dir = site({
      'robots.txt': robots,
      'sitemap-index.xml': '<sitemapindex></sitemapindex>',
      'en/index.html': page('', '<a href="/en/gone/">x</a><a href="/2026-redesign.fratwn.org/en/">y</a>'),
    });
    const { faults } = checkLinks(dir, ROOT);
    expect(faults).toContain('/en/index.html: no file for /en/gone/');
    expect(faults).toContain('/en/index.html: no file for /2026-redesign.fratwn.org/en/');
    expect(faults).toContain('/en/index.html: names the default test address (2026-redesign.fratwn.org)');
  });

  it('finds a canonical URL on the wrong site', () => {
    const dir = site({
      'robots.txt': robots,
      'sitemap-index.xml': '<sitemapindex></sitemapindex>',
      'en/index.html': page('<link rel="canonical" href="https://other.test/en/">', ''),
    });
    expect(checkLinks(dir, ROOT).faults).toEqual(
      ['/en/index.html: rel=canonical is not under https://example.test/: https://other.test/en/']);
  });

  it('wants the robots meta tag, robots.txt and _headers of a test deploy', () => {
    const env = { ...ROOT, SITE_NOINDEX: '1', DEPLOY_TARGET: 'cloudflare' };
    const good = site({
      'robots.txt': 'User-agent: *\nDisallow: /\n',
      '_headers': '/*\n  X-Robots-Tag: noindex, nofollow\n',
      '_redirects': '/Old.html /en/ 301\n/2024news/202401:day.html /en/2024-01-:day/ 301\n',
      '404.html': page('<meta name="robots" content="noindex, nofollow">', ''),
      'en/index.html': page('<meta name="robots" content="noindex, nofollow">', ''),
      'en/2024-01-05/index.html': page('<meta name="robots" content="noindex, nofollow">', ''),
    });
    expect(checkLinks(good, env).faults).toEqual([]);

    const bad = site({
      'robots.txt': robots,
      '_redirects': '/Old.html /en/gone/ 301\n',
      'Old.html': page('<meta name="robots" content="noindex, nofollow">', ''),
      'sitemap-index.xml': '<sitemapindex></sitemapindex>',
      'en/index.html': page('', ''),
    });
    expect(checkLinks(bad, env).faults.sort()).toEqual([
      '/404.html: missing',
      '/_headers: no X-Robots-Tag',
      '/_redirects: a stub was also built for /Old.html',
      '/_redirects: no file for target /en/gone/',
      '/en/index.html: has no robots noindex meta tag',
      '/robots.txt: does not disallow everything',
      '/robots.txt: names a sitemap',
    ]);
  });
});
