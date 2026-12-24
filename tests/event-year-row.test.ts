// tests/event-year-row.test.ts
// 國內活動 and 國際交流: the head band shows only the section's name, and the
// years are a row directly under it (YearRow.astro), each year a page.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const css = readFileSync(fileURLToPath(new URL('../src/styles/base.css', import.meta.url)), 'utf8');
const page = (path: string) => readFileSync(`${dist}${path}index.html`, 'utf8');
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// These read dist/. The deploy runs the tests before the build, so they skip when dist/ is missing.
describe.skipIf(!existsSync(dist))('the pages of an event section (requires a prior `npm run build`)', () => {
  const pages = [
    ['zh-tw/domestic/', '國內活動', '2026'],
    ['zh-tw/domestic/2023/', '國內活動', '2023'],
    ['zh-tw/international/', '國際交流', '2026'],
    ['zh-tw/international/2019/', '國際交流', '2019'],
    ['ja/domestic/2023/', '国内活動', '2023'],
    ['en/international/', 'International Exchange', '2026'],
    ['en/international/2019/', 'International Exchange', '2019'],
  ] as const;

  it.each(pages)('%s: the band, then the row of years with one active item', (path, name, active) => {
    const html = page(path);
    // The row follows the band at once, inside the same block.
    expect(html).toMatch(/<div class="listing-page"[^>]*>\s*(?:<!--[\s\S]*?-->\s*)*<header class="band-head"[\s\S]*?<\/header>\s*<nav class="tl-years"/);
    const row = html.match(/<nav class="tl-years"[\s\S]*?<\/nav>/)![0];
    const items = [...row.matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g)];
    expect(items.filter((m) => m[1].includes('aria-current="page"')).map((m) => m[1].match(/data-year="([^"]*)"/)![1])).toEqual([active]);
    // Every item is a year with its count: the number for the eye, a phrase for a screen reader.
    for (const [, attrs, inner] of items) {
      expect(attrs).toMatch(/data-year="\d{4}"/);
      expect(inner).toMatch(/<span class="tl-years-n" aria-hidden="true">\d+<\/span><span class="sr-only">, [^<]*\d[^<]*<\/span>$/);
    }
    // No item is called "recent"; the years go from the newest down.
    const years = items.map((m) => Number(m[1].match(/data-year="(\d{4})"/)![1]));
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(new Set(years).size).toBe(years.length);
    // Every item is a link to a page, not a jump inside the page.
    const hrefs = [...row.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(2);
    for (const h of hrefs) expect(h).toMatch(/\/(domestic|international)\/(\d{4}\/)?$/);
    expect(hrefs[0]).toMatch(/\/(domestic|international)\/$/);
    // The old menu is gone.
    expect(html).not.toMatch(/year-nav|year-select|band-year/);
    expect(text(html.match(/<header class="band-head"[\s\S]*?<\/header>/)![0]).startsWith(name)).toBe(true);
  });

  it('a year page keeps its year in the h1 as hidden text, and in the title', () => {
    const html = page('zh-tw/domestic/2023/');
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1];
    expect(h1).toMatch(/^國內活動\s+<span class="sr-only">2023<\/span>$/);
    expect(html).toMatch(/<title>國內活動 2023 — 福和會<\/title>/);
    // The first page is the page of the newest year: the same form.
    const first = page('zh-tw/domestic/');
    expect(first.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1]).toMatch(/^國內活動\s+<span class="sr-only">2026<\/span>$/);
    expect(first).toMatch(/<title>國內活動 2026 — 福和會<\/title>/);
  });

  it('the first page shows every event of the newest year and no other; that year has no page of its own', () => {
    for (const section of ['domestic', 'international']) {
      const html = page(`zh-tw/${section}/`);
      const row = html.match(/<nav class="tl-years"[\s\S]*?<\/nav>/)![0];
      const count = Number(row.match(/aria-current="page"[\s\S]*?<span class="tl-years-n" aria-hidden="true">(\d+)</)![1]);
      const cards = html.match(/<article class="card/g) ?? [];
      expect(cards.length, section).toBe(count);
      const datetimes = [...html.matchAll(/<div class="listing">[\s\S]*$/g)][0][0].match(/datetime="(\d{4})/g) ?? [];
      expect(new Set(datetimes).size, section).toBe(1);
      expect(existsSync(`${dist}zh-tw/${section}/2026/index.html`), section).toBe(false);
      expect(row).toContain(`href="/2026-redesign.fratwn.org/zh-tw/${section}/"`);
    }
  });

  it('the first page has the count of all events in the band; a year page has no line', () => {
    expect(page('zh-tw/domestic/')).toMatch(/<p class="band-line">[^<]*場活動<\/p>/);
    expect(page('zh-tw/domestic/2023/').match(/<header class="band-head"[\s\S]*?<\/header>/)![0]).not.toContain('band-line');
  });
});

describe('the list under the row of years', () => {
  it('has no rule above its first event; the home page list keeps its rule', () => {
    expect(css).toMatch(/^\.card:first-child \{ border-top: 2px solid var\(--table\); \}/m);
    expect(css).toMatch(/^\.listing-page \.card:first-child \{ border-top: 0; padding-top: 0; \}/m);
    expect(css).toMatch(/^\.listing-page > \.band-head \{ margin-bottom: 0; \}/m);
  });

  it('the old year menu has no styles left', () => {
    expect(css).not.toMatch(/\.year-nav|\.year-select|\.year-more/);
  });
});
