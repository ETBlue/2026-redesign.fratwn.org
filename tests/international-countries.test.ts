// tests/international-countries.test.ts
// The built pages of 國際交流: all events on the first page, one page per
// country, and the row of countries under the band.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COUNTRY_NAME, ALL_LABEL } from '../src/lib/countries';
import { LOCALES } from '../src/lib/locale';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const page = (path: string) => readFileSync(`${dist}${path}index.html`, 'utf8');
const rowOf = (html: string) => {
  const row = html.match(/<nav class="tl-years"[\s\S]*?<\/nav>/)![0];
  return [...row.matchAll(/<a href="([^"]*)" data-year="([^"]*)"( aria-current="page")?>[\s\S]*?<span class="tl-years-n" aria-hidden="true">(\d+)<\/span><span class="sr-only">, ([^<]*)<\/span><\/a>/g)]
    .map((m) => ({ href: m[1], label: m[2], current: !!m[3], count: Number(m[4]), phrase: m[5] }));
};
const cards = (html: string) => (html.match(/<article class="card/g) ?? []).length;

// These read dist/. The deploy runs the tests before the build, so they skip when dist/ is missing.
describe.skipIf(!existsSync(dist))('國際交流 by country (requires a prior `npm run build`)', () => {
  it.each(LOCALES)('%s: the first page shows all events, with "all" active in the row', (locale) => {
    const html = page(`${locale}/international/`);
    const row = rowOf(html);
    expect(row[0]).toMatchObject({ label: ALL_LABEL[locale], current: true, count: 14 });
    expect(row[0].href).toMatch(new RegExp(`/${locale}/international/$`));
    expect(row.filter((r) => r.current)).toHaveLength(1);
    expect(cards(html)).toBe(14);
    // The countries follow, the largest first.
    const counts = row.slice(1).map((r) => r.count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(row.slice(1, 3).map((r) => r.label)).toEqual([COUNTRY_NAME.jp[locale], COUNTRY_NAME.us[locale]]);
    // The newest event is first.
    const years = [...html.slice(html.indexOf('<div class="listing">')).matchAll(/datetime="(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
    expect(years[0] >= years[years.length - 1]).toBe(true);
    // A screen reader hears a phrase after each name, not a bare number.
    for (const r of row) expect(r.phrase).toMatch(/\d/);
    expect(row.every((r) => r.phrase !== String(r.count))).toBe(true);
  });

  it('each country has a page with as many events as its count, and that country is active', () => {
    const row = rowOf(page('zh-tw/international/'));
    for (const r of row.slice(1)) {
      const code = r.href.match(/\/international\/([a-z]{2})\/$/)![1];
      for (const locale of LOCALES) {
        const html = page(`${locale}/international/${code}/`);
        expect(cards(html), `${locale} ${code}`).toBe(r.count);
        expect(rowOf(html).filter((x) => x.current).map((x) => x.label)).toEqual([COUNTRY_NAME[code][locale]]);
      }
    }
  });

  it('a country page has the country in the title and as hidden text in the h1; the band keeps the total', () => {
    const html = page('zh-tw/international/jp/');
    expect(html).toMatch(/<title>國際交流 日本 — 福和會<\/title>/);
    expect(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1]).toMatch(/^國際交流\s+<span class="sr-only">日本<\/span>$/);
    expect(page('zh-tw/international/').match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1]).toBe('國際交流');
    const line = (h: string) => h.match(/<p class="band-line">([^<]*)<\/p>/)![1];
    expect(line(html)).toBe(line(page('zh-tw/international/')));
    expect(line(html)).toContain('14');
    expect(page('en/international/us/')).toMatch(/<title>International Exchange United States — 福和會<\/title>/);
  });

  it('the section has no year pages, and no page links to one', () => {
    for (const locale of LOCALES) {
      const dirs = readdirSync(`${dist}${locale}/international/`).filter((d) => d !== 'index.html');
      for (const d of dirs) expect(d, locale).toMatch(/^[a-z]{2}$/);
    }
    for (const p of ['zh-tw/', 'zh-tw/international/', 'zh-tw/about/', 'zh-tw/about/timeline/', 'zh-tw/events/2019-08-31-j-cpac/', 'en/events/2026-04-11-democracy-shield/']) {
      if (!existsSync(`${dist}${p}index.html`)) continue;
      expect(page(p), p).not.toMatch(/\/international\/\d{4}\//);
    }
    const sitemaps = readdirSync(dist).filter((f) => /^sitemap.*\.xml$/.test(f));
    for (const f of sitemaps) expect(readFileSync(`${dist}${f}`, 'utf8'), f).not.toMatch(/\/international\/\d{4}\//);
  });

  it('an event of 國際交流 has no year in its breadcrumb', () => {
    const html = page('zh-tw/events/2019-08-31-j-cpac/');
    const crumbs = html.match(/<nav class="breadcrumb"[\s\S]*?<\/nav>/)![0];
    expect(crumbs).toContain('/zh-tw/international/"');
    expect(crumbs).not.toMatch(/>2019</);
  });
});
