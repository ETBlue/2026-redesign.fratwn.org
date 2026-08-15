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
   * The timeline keeps the bare about/ it has always had. Moving it to a
   * sub-path would strand every existing inbound link and the About.html legacy
   * stub, which maps to about/ (src/lib/legacy-map.ts).
   */
  it('keeps the timeline on about/ itself', () => {
    expect(TAB_PATH.milestones).toBe('about/');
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

  it.each(cases)('shows all three tabs on $locale $tab', ({ locale, tab }) => {
    const html = readFileSync(pageFor(locale, tab), 'utf8');
    const strip = html.match(/<nav class="about-tabs"[\s\S]*?<\/nav>/)?.[0] ?? '';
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
   * Three pages under one section is exactly where a shared h1 gets copied in.
   * The tab pages take their own tab's label; the timeline keeps the section
   * title, which is the only heading of the three that may be 關於本會.
   */
  it.each(LOCALES)('gives %s three distinct about h1s', (locale) => {
    const h1s = ABOUT_TABS.map((tab) => {
      const html = readFileSync(pageFor(locale, tab), 'utf8');
      const all = html.match(/<h1[ >][\s\S]*?<\/h1>/g) ?? [];
      expect(all, `${locale}/${TAB_PATH[tab]} h1 count`).toHaveLength(1);
      return all[0].replace(/<[^>]+>/g, '').trim();
    });
    expect(new Set(h1s).size, `${locale} about h1s: ${h1s.join(' | ')}`).toBe(h1s.length);
    expect(h1s[1]).toBe(TAB_LABEL.roster[locale]);
    expect(h1s[2]).toBe(TAB_LABEL.publications[locale]);
  });

  it.each(LOCALES)('gives %s three distinct about titles', (locale) => {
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
  it.each(LOCALES)('leaves %s about/ with the timeline alone', (locale) => {
    const html = readFileSync(pageFor(locale, 'milestones'), 'utf8');
    expect(html).not.toContain('class="roster"');
    expect(html).not.toContain('class="publications"');
  });
});
