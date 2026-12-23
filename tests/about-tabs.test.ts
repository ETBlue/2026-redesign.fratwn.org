import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ABOUT_TABS, TAB_LABEL, TAB_PATH, ABOUT_SECTION_LABEL } from '../src/lib/about-tabs';
import { LOCALES, type Locale } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * 關於本會 is three routes rather than one scrolling page, and the tab strip is
 * navigation rather than a widget — so what can go wrong is a route dropping
 * out, a tab strip going missing from one of the nine pages, or two pages
 * ending up with the same heading. These pin all three.
 */
describe('the About tabs', () => {
  it('has a label for every tab in every locale', () => {
    for (const tab of ABOUT_TABS) {
      expect(Object.keys(TAB_LABEL[tab]).sort()).toEqual([...LOCALES].sort());
      for (const locale of LOCALES) expect(TAB_LABEL[tab][locale].trim()).not.toBe('');
    }
    expect(Object.keys(ABOUT_SECTION_LABEL).sort()).toEqual([...LOCALES].sort());
  });

  /** Three tabs that read alike are three tabs nobody can tell apart. */
  it('gives no two tabs the same label within a locale', () => {
    for (const locale of LOCALES) {
      const labels = ABOUT_TABS.map((t) => TAB_LABEL[t][locale]);
      expect(new Set(labels).size, `${locale} has a duplicate tab label`).toBe(labels.length);
    }
  });

  /**
   * The section's first page keeps the bare about/ it has always had, so every
   * existing inbound link and the About.html legacy stub, which maps to about/
   * (src/lib/legacy-map.ts), still land on a real page. The timeline is one
   * step below it.
   */
  it('keeps the first page on about/ itself, and the timeline at about/timeline/', () => {
    expect(TAB_PATH.milestones).toBe('about/');
    expect(TAB_PATH.timeline).toBe('about/timeline/');
    expect([...ABOUT_TABS]).toEqual(['milestones', 'timeline', 'roster', 'publications']);
    for (const tab of ABOUT_TABS) expect(TAB_PATH[tab].startsWith('about/')).toBe(true);
    expect(new Set(Object.values(TAB_PATH)).size).toBe(ABOUT_TABS.length);
  });
});

// Skipped when dist/ doesn't exist, matching tests/legacy-map.test.ts.
describe.skipIf(!existsSync(distDir))('dist/ output (requires a prior `npm run build`)', () => {
  const pageFor = (locale: Locale, tab: (typeof ABOUT_TABS)[number]) =>
    `${distDir}${locale}/${TAB_PATH[tab]}index.html`;

  const cases = LOCALES.flatMap((locale) => ABOUT_TABS.map((tab) => ({ locale, tab })));

  it.each(cases)('builds $locale $tab', ({ locale, tab }) => {
    expect(existsSync(pageFor(locale, tab)), `${locale}/${TAB_PATH[tab]} missing`).toBe(true);
  });

  it.each(cases)('shows all four tabs on $locale $tab', ({ locale, tab }) => {
    const html = readFileSync(pageFor(locale, tab), 'utf8');
    const strip = html.match(/<nav class="tab-strip"[\s\S]*?<\/nav>/)?.[0] ?? '';
    expect(strip, `${locale}/${TAB_PATH[tab]} has no tab strip`).not.toBe('');

    for (const other of ABOUT_TABS) {
      expect(strip, `${locale}/${TAB_PATH[tab]} is missing the ${other} tab`).toContain(
        `>${TAB_LABEL[other][locale]}</a>`,
      );
    }
    // Exactly one link, and the right one, is marked as the page you are on.
    expect(strip.match(/aria-current="page"/g) ?? []).toHaveLength(1);
    expect(strip).toMatch(
      new RegExp(`aria-current="page"[^>]*>${TAB_LABEL[tab][locale]}</a>`),
    );
  });

  /**
   * Each route's h1 is its own tab's name — 大事紀, 福和會成員, 出版品 — at the
   * page-title size (owner decision 29, 2026-09-22). Before that the three
   * shared one h1, the section's name, set as an 11px accent eyebrow above the
   * strip, and each page's real subject was a heading one or two sizes smaller
   * than the tab that opened it.
   *
   * Still exactly one h1 per route: a page that loses its heading, or that
   * grows a second one by putting the section's name back, fails here.
   */
  const text = (html: string) => html.replace(/<[^>]+>/g, '').trim();

  it.each(cases)('heads $locale $tab with the tab\'s own name', ({ locale, tab }) => {
    const html = readFileSync(pageFor(locale, tab), 'utf8');

    const h1s = html.match(/<h1[ >][\s\S]*?<\/h1>/g) ?? [];
    expect(h1s, `${locale}/${TAB_PATH[tab]} h1 count`).toHaveLength(1);
    // The first tab's h1 is the section's name, then the organisation's name as the drawing.
    const heading = text(h1s[0]).replace(/\s+/g, ' ');
    if (tab === 'milestones') expect(heading.startsWith(`${TAB_LABEL[tab][locale]} — `), heading).toBe(true);
    else expect(heading, `${locale}/${TAB_PATH[tab]} h1`).toBe(TAB_LABEL[tab][locale]);
  });

  /**
   * The eyebrow is gone from all three. `.section-label` is still the right
   * class on a section listing and a year archive, so what is pinned is that no
   * About page prints the section's name as a heading of its own — the header's
   * current-section marker, the breadcrumb and the strip's aria-label all say
   * it already.
   */
  it.each(cases)('prints no section eyebrow on $locale $tab', ({ locale, tab }) => {
    const html = readFileSync(pageFor(locale, tab), 'utf8');
    expect(html, `${locale}/${TAB_PATH[tab]} still has a .section-label heading`)
      .not.toContain('class="section-label"');

    const strip = html.match(/<nav class="tab-strip"[\s\S]*?<\/nav>/)?.[0] ?? '';
    expect(strip, "the strip's accessible name is the section's")
      .toContain(`aria-label="${ABOUT_SECTION_LABEL[locale]}"`);
  });

  /** Strip first, then the page's title under it. */
  it.each(cases)('puts the $locale $tab h1 below the tab strip', ({ locale, tab }) => {
    const html = readFileSync(pageFor(locale, tab), 'utf8');
    const h1 = html.search(/<h1[ >]/);
    const strip = html.search(/<nav class="tab-strip"/);
    expect(h1, 'no h1').toBeGreaterThan(-1);
    expect(strip, 'no tab strip').toBeGreaterThan(-1);
    expect(h1, 'the h1 is not below the tab strip').toBeGreaterThan(strip);
  });

  /**
   * The <title> is the other thing that tells the three apart, in a search
   * result or a browser tab. The timeline's is the section's own name — it is
   * the section's landing page, and the About.html legacy stub lands on it; the
   * other two are named for their own contents.
   */
  it.each(LOCALES)('gives %s four distinct about titles', (locale) => {
    const titles = ABOUT_TABS.map((tab) => {
      const html = readFileSync(pageFor(locale, tab), 'utf8');
      return html.match(/<title>([\s\S]*?)<\/title>/)?.[1].trim() ?? '';
    });
    for (const t of titles) expect(t).not.toBe('');
    expect(new Set(titles).size, `${locale} about titles: ${titles.join(' | ')}`).toBe(
      titles.length,
    );
  });

  /**
   * The roster and the publications list left the timeline page when they became
   * their own routes. If one is ever re-added there it would ship twice.
   */
  it.each(LOCALES)('leaves %s about/ with the introduction alone', (locale) => {
    const html = readFileSync(pageFor(locale, 'milestones'), 'utf8');
    expect(html).not.toContain('class="roster"');
    expect(html).not.toContain('class="publications"');
    expect(html).not.toContain('class="timeline"');
  });
});
