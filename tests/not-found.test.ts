// The 404 page: src/pages/404.astro, src/lib/not-found.ts.
//
// The second half reads dist/, so run `npm run build` first. For a build
// with another address, run the tests with the same SITE_URL, BASE_PATH,
// SITE_NOINDEX and DEPLOY_TARGET the build had.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { Parser } from 'htmlparser2';
import { basePrefix, noIndex } from '../src/lib/deploy-env.mjs';
import { LOCALES } from '../src/lib/locale';
import { NOT_FOUND, localeOfPath, notFoundLinks, notFoundTitle } from '../src/lib/not-found';
import { SITE_NAV } from '../src/lib/site-nav';

describe('the words of the 404 page', () => {
  it('has a title, a sentence and a hint in each language', () => {
    for (const locale of LOCALES) {
      for (const key of ['title', 'lede', 'hint'] as const) {
        expect(NOT_FOUND[locale][key].trim().length, `${locale} ${key}`).toBeGreaterThan(0);
      }
      expect(notFoundTitle(locale)).toBe(`${NOT_FOUND[locale].title} — 福和會`);
    }
  });

  it('links to the home page, 十分鐘知天下, the two event sections and 關於本會', () => {
    for (const locale of LOCALES) {
      expect(notFoundLinks(locale).map((l) => l.path)).toEqual([
        '', 'conservative-values/daily-news/', 'domestic/', 'international/', 'about/',
      ]);
    }
    expect(notFoundLinks('zh-tw').map((l) => l.label)).toEqual(['首頁', '十分鐘知天下', '國內活動', '國際交流', '關於本會']);
  });

  it('calls a section by the name the main menu gives it', () => {
    for (const locale of LOCALES) {
      for (const link of notFoundLinks(locale)) {
        const item = SITE_NAV[locale].find((i) => i.href === link.path);
        if (item) expect(link.label).toBe(item.label);
      }
    }
  });

  it('says nothing about members or parties', () => {
    const text = LOCALES.flatMap((l) => Object.values(NOT_FOUND[l])).join(' ');
    expect(text).not.toMatch(/政黨|黨|政党|party|會員|会員|member|\d/i);
  });
});

describe('the language of an unknown address', () => {
  it('is ja or en when the address starts with it', () => {
    expect(localeOfPath('/ja/no-such-page/')).toBe('ja');
    expect(localeOfPath('/en/a/b/c.html')).toBe('en');
    expect(localeOfPath('/en')).toBe('en');
  });
  it('is TW Mandarin for every other address', () => {
    for (const path of ['/', '/zh-tw/x/', '/no-such-page/', '/japan/', '/english.html', '/x/ja/']) {
      expect(localeOfPath(path), path).toBe('zh-tw');
    }
  });
  it('looks after the base path', () => {
    expect(localeOfPath('/sub/ja/x/', '/sub')).toBe('ja');
    expect(localeOfPath('/sub/en/', '/sub')).toBe('en');
    expect(localeOfPath('/sub/x/', '/sub')).toBe('zh-tw');
    // A folder whose name only starts like the base path is not the base path.
    expect(localeOfPath('/subway/ja/', '/sub')).toBe('zh-tw');
  });
});

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
describe.skipIf(!existsSync(`${dist}zh-tw/index.html`))('404.html in dist/', () => {
  const prefix = basePrefix();
  const read = () => readFileSync(`${dist}404.html`, 'utf8');

  /** Every tag of the page, with its attributes. */
  const tags = () => {
    const found: Array<{ name: string; attrs: Record<string, string> }> = [];
    const parser = new Parser({ onopentag: (name, attrs) => { found.push({ name, attrs }); } });
    parser.write(read());
    parser.end();
    return found;
  };

  it('is in the root folder of the build, and only there', () => {
    expect(existsSync(`${dist}404.html`)).toBe(true);
    expect(existsSync(`${dist}404/index.html`)).toBe(false);
  });

  it('uses the site layout: header, footer, stylesheet and the display fonts', () => {
    const html = read();
    expect(html).toContain('class="site-header"');
    expect(html).toContain('class="site-footer"');
    expect(html).toContain('class="skip-link"');
    const sheets = tags().filter((t) => t.name === 'link' && t.attrs.rel === 'stylesheet').map((t) => t.attrs.href);
    expect(sheets.some((href) => href.startsWith(`${prefix}/_astro/`))).toBe(true);
    expect(sheets.some((href) => href.startsWith(`${prefix}/fonts/`))).toBe(true);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
  });

  it('always tells search engines to leave it out', () => {
    const robots = tags().filter((t) => t.name === 'meta' && t.attrs.name === 'robots');
    expect(robots).toHaveLength(1);
    expect(robots[0].attrs.content).toBe(noIndex() ? 'noindex, nofollow' : 'noindex');
  });

  it('has no canonical link, no hreflang and no share tags', () => {
    const all = tags();
    expect(all.filter((t) => t.name === 'link' && ['canonical', 'alternate'].includes(t.attrs.rel))).toEqual([]);
    expect(all.filter((t) => t.name === 'meta' && /^(og|twitter):/.test(t.attrs.property ?? t.attrs.name ?? ''))).toEqual([]);
  });

  it('writes every link and asset in full from the base path', () => {
    const urls = tags().flatMap((t) => [
      ...['href', 'src'].map((a) => t.attrs[a]),
      ...(t.attrs.srcset ?? '').split(',').map((part) => part.trim().split(/\s+/)[0]),
    ]).filter((u): u is string => !!u);
    expect(urls.length).toBeGreaterThan(20);
    for (const url of urls) {
      if (/^(#|[a-z][a-z0-9+.-]*:)/i.test(url)) continue; // on this page, or another site, mailto:, tel:
      expect(url.startsWith(`${prefix}/`), url).toBe(true);
    }
  });

  it('has the message and the links in the three languages, TW Mandarin shown in full', () => {
    const html = read();
    for (const locale of LOCALES) {
      const text = NOT_FOUND[locale];
      expect(html, locale).toContain(text.title);
      expect(html, locale).toContain(text.lede);
      for (const link of notFoundLinks(locale)) {
        expect(html, `${locale} ${link.path}`).toContain(`href="${prefix}/${locale}/${link.path}"`);
        expect(existsSync(`${dist}${locale}/${link.path}index.html`), `${locale}/${link.path}`).toBe(true);
      }
    }
    const main = tags().filter((t) => /\bis-main\b/.test(t.attrs.class ?? ''));
    expect(main.map((t) => `${t.name} ${t.attrs['data-nf']} ${t.attrs.lang}`)).toEqual(['span zh-tw zh-Hant', 'section zh-tw zh-Hant']);
    const blocks = tags().filter((t) => t.name === 'section' && /\bnf-msg\b/.test(t.attrs.class ?? ''));
    expect(blocks.map((t) => t.attrs.lang)).toEqual(['zh-Hant', 'ja', 'en']);
  });

  it('is in no sitemap', () => {
    const sitemaps = readdirSync(dist).filter((f) => /^sitemap.*\.xml$/.test(f));
    expect(sitemaps.length).toBeGreaterThan(0);
    for (const file of sitemaps) expect(readFileSync(`${dist}${file}`, 'utf8'), file).not.toMatch(/\/404(\.html|\/)?</);
  });
});
