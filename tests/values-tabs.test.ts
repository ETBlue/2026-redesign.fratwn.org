import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  VALUES_TABS,
  VALUES_TAB_LABEL,
  VALUES_TAB_PATH,
  VALUES_SECTION_LABEL,
  VALUES_TAB_TABLE,
  type ValuesTab,
} from '../src/lib/values-tabs';
import { ABOUT_TAB_TABLE } from '../src/lib/about-tabs';
import { VALUE_POINTS, VALUE_QUOTE } from '../src/lib/value-points';
import { SLOGANS } from '../src/lib/slogan';
import type { TabTable } from '../src/lib/tab-strip';
import { SITE_NAV, SECTION_PATHS } from '../src/lib/site-nav';
import { LOCALES, type Locale } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * Both strips are built from a TabTable and rendered by one component, so the
 * checks that used to belong to 關於本會 alone now run over both tables. A new
 * section added later gets them for free by appending one line here.
 */
const TABLES: Array<[string, TabTable]> = [
  ['關於本會', ABOUT_TAB_TABLE],
  ['保守價值', VALUES_TAB_TABLE],
];

describe.each(TABLES)('the %s tab table', (_name, table) => {
  it('has a label for every tab in every locale', () => {
    for (const tab of table.tabs) {
      expect(Object.keys(table.label[tab]).sort()).toEqual([...LOCALES].sort());
      for (const locale of LOCALES) expect(table.label[tab][locale].trim()).not.toBe('');
    }
    expect(Object.keys(table.sectionLabel).sort()).toEqual([...LOCALES].sort());
  });

  /** Tabs that read alike are tabs nobody can tell apart. */
  it('gives no two tabs the same label within a locale', () => {
    for (const locale of LOCALES) {
      const labels = table.tabs.map((t) => table.label[t][locale]);
      expect(new Set(labels).size, `${locale} has a duplicate tab label`).toBe(labels.length);
    }
  });

  /**
   * Each tab needs its own path, and each path needs its trailing slash — that
   * slash is what makes isCurrentSection() match at a segment boundary.
   */
  it('gives every tab its own path, with a trailing slash', () => {
    expect(new Set(Object.values(table.path)).size).toBe(table.tabs.length);
    for (const tab of table.tabs) {
      expect(table.path[tab].endsWith('/'), `${String(tab)} needs a trailing slash`).toBe(true);
      expect(table.path[tab].startsWith('/'), `${String(tab)} is locale-relative`).toBe(false);
    }
  });
});

describe('the 保守價值 tabs', () => {
  it('lists the section itself, the quiz and the archive, in that order', () => {
    expect(VALUES_TABS).toEqual(['values', 'leftOrRight', 'dailyNews']);
  });

  /**
   * Neither the quiz nor the archive moved under conservative-values/ (spec
   * §10.2). If one ever does, SECTION_PATHS in site-nav.ts has to lose that
   * entry, and this test is the reminder.
   */
  it('keeps the quiz and the archive on their own top-level paths', () => {
    expect(VALUES_TAB_PATH).toEqual({
      values: 'conservative-values/',
      leftOrRight: 'left-or-right/',
      dailyNews: 'daily-news/',
    });
  });

  /** The quiz is 左右大測驗 in the strip, never 左右大論壇 — that is the event
   * series 福和會 ran in 2025 (decision 23). */
  it('labels the quiz 左右大測驗, not 左右大論壇', () => {
    expect(VALUES_TAB_LABEL.leftOrRight).toEqual({
      'zh-tw': '左右大測驗',
      ja: '左右診断テスト',
      en: 'Left or Right?',
    });
    for (const locale of LOCALES) {
      for (const tab of VALUES_TABS) {
        expect(VALUES_TAB_LABEL[tab][locale]).not.toContain('論壇');
      }
    }
  });

  /**
   * The first tab is the opinion list, 保守觀點 — 福和會's own heading over that
   * list on the legacy pages. It is deliberately NOT the section's name any
   * more (decision 30): the header, the breadcrumb and the hero above the strip
   * all say 保守價值, and a tab that repeated it told a reader nothing about the
   * page it opens.
   */
  it('labels the first tab 保守觀點, not the section name', () => {
    expect(VALUES_TAB_LABEL.values).toEqual({
      'zh-tw': '保守觀點',
      ja: '保守観点',
      en: 'FRA Points of View',
    });
    for (const locale of LOCALES) {
      expect(VALUES_TAB_LABEL.values[locale], `${locale} first tab`).not.toBe(
        VALUES_SECTION_LABEL[locale],
      );
    }
  });

  /** The header still names the section, and the section label is what it uses. */
  it('keeps the header item on the section name', () => {
    for (const locale of LOCALES) {
      const item = SITE_NAV[locale].find((i) => i.href === VALUES_TAB_PATH.values);
      expect(item, `${locale} has no 保守價值 nav item`).toBeTruthy();
      expect(item!.label, `${locale} header label`).toBe(VALUES_SECTION_LABEL[locale]);
    }
  });

  /**
   * The strip and the header must agree about what is in this section. Every
   * tab path has to be one the header lights 保守價值 on — either the section's
   * own href or an entry in SECTION_PATHS.
   */
  it('has every tab path covered by the header rule', () => {
    const own = VALUES_TAB_PATH.values;
    const covered = new Set([own, ...(SECTION_PATHS[own] ?? [])]);
    for (const tab of VALUES_TABS) {
      expect(covered.has(VALUES_TAB_PATH[tab]), `${tab} is not in the header's match list`).toBe(
        true,
      );
    }
  });
});

// Skipped when dist/ doesn't exist, matching tests/legacy-map.test.ts.
describe.skipIf(!existsSync(distDir))('dist/ output (requires a prior `npm run build`)', () => {
  const pageFor = (locale: Locale, tab: ValuesTab) =>
    `${distDir}${locale}/${VALUES_TAB_PATH[tab]}index.html`;

  const cases = LOCALES.flatMap((locale) => VALUES_TABS.map((tab) => ({ locale, tab })));

  it.each(cases)('builds $locale $tab', ({ locale, tab }) => {
    expect(existsSync(pageFor(locale, tab)), `${locale}/${VALUES_TAB_PATH[tab]} missing`).toBe(
      true,
    );
  });

  const stripOf = (html: string) => html.match(/<nav class="tab-strip"[\s\S]*?<\/nav>/)?.[0] ?? '';

  it.each(cases)('shows all three tabs on $locale $tab', ({ locale, tab }) => {
    const strip = stripOf(readFileSync(pageFor(locale, tab), 'utf8'));
    expect(strip, `${locale}/${VALUES_TAB_PATH[tab]} has no tab strip`).not.toBe('');

    for (const other of VALUES_TABS) {
      expect(strip, `${locale}/${VALUES_TAB_PATH[tab]} is missing the ${other} tab`).toContain(
        `>${VALUES_TAB_LABEL[other][locale]}</a>`,
      );
    }
    expect(strip.match(/aria-current="page"/g) ?? []).toHaveLength(1);
    expect(strip).toContain(`aria-current="page">${VALUES_TAB_LABEL[tab][locale]}</a>`);
  });

  /**
   * A day page is inside the section without being one of its tabs, so it
   * carries the strip with 十分鐘知天下 marked. 2,087 days x 3 locales, one
   * sample each.
   */
  it.each(LOCALES)('marks 十分鐘知天下 on a %s day page', (locale) => {
    const html = readFileSync(`${distDir}${locale}/daily-news/2026-08-10/index.html`, 'utf8');
    const strip = stripOf(html);
    expect(strip, 'a day page has no tab strip').not.toBe('');
    expect(strip).toContain(`aria-current="page">${VALUES_TAB_LABEL.dailyNews[locale]}</a>`);
    expect(strip.match(/aria-current="page"/g) ?? []).toHaveLength(1);
  });

  /**
   * The section's hero: its name, its slogan and its six value bullets, above
   * the tab strip. Owner decision 30.
   *
   * It is one block shown on three pages, so the three must carry the same one,
   * and each must carry it once.
   */
  const heroName = (html: string) =>
    [...html.matchAll(/<p class="values-hero-name">([^<]*)<\/p>/g)].map((m) => m[1]);

  /** The rendered bullets, one string per <li>, with the <strong> tags removed. */
  const heroPoints = (html: string) => {
    const list = html.match(/<ul class="values-points"[\s\S]*?<\/ul>/)?.[0] ?? '';
    return [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
  };

  /** What VALUE_POINTS says those lines are, as plain text. */
  const expectedPoints = (locale: Locale) =>
    (VALUE_POINTS[locale] ?? []).map((point) =>
      point.map((run) => (typeof run === 'string' ? run : run.strong)).join(''),
    );

  it.each(cases)('shows the section hero once on $locale $tab', ({ locale, tab }) => {
    const html = readFileSync(pageFor(locale, tab), 'utf8');
    expect(html.match(/class="values-hero"/g) ?? [], 'hero count').toHaveLength(1);
    expect(heroName(html)).toEqual([VALUES_SECTION_LABEL[locale]]);
    expect(html.match(/<p class="slogan-headline"/g) ?? [], 'slogan count').toHaveLength(1);
    expect(heroPoints(html), `${locale} bullets`).toEqual(expectedPoints(locale));
  });

  /**
   * The bullets used to be the opening list of the Markdown prose. They are
   * data now (src/lib/value-points.ts) and the Markdown no longer has them, so
   * each line has to appear on the page exactly once — in the hero.
   *
   * Counted on the text of the whole page with the tags stripped, because the
   * hero sets terms of each line in <strong>: a search for the line as a
   * literal string would find neither copy.
   */
  it.each(LOCALES)('prints each %s value bullet once on the page, not twice', (locale) => {
    const text = readFileSync(pageFor(locale, 'values'), 'utf8').replace(/<[^>]+>/g, '');
    for (const line of expectedPoints(locale)) {
      expect(text.split(line).length - 1, `${locale}: ${line}`).toBe(1);
    }
  });

  /**
   * English has no such list at all — legacy/ConserveEN.html carries the Barry
   * Goldwater quotation instead, and inventing six English bullets would be
   * putting words in the organisation's mouth. So English gets no empty <ul>;
   * it gets the quotation in that slot.
   */
  it('gives the English hero the quotation and no bullet list', () => {
    expect(VALUE_POINTS.en).toBeUndefined();
    expect(VALUE_QUOTE.en).toBeDefined();
    const html = readFileSync(pageFor('en', 'values'), 'utf8');
    expect(html).toContain('class="values-hero"');
    expect(html).not.toContain('class="values-points"');
    expect(html).toContain('class="values-quote"');
  });

  /**
   * Chinese and Japanese must not gain a quotation, and English must not gain
   * bullets. One slot, one filling, per locale.
   */
  it('fills the slot under the slogan exactly once in every locale', () => {
    for (const locale of LOCALES) {
      const hasPoints = VALUE_POINTS[locale] !== undefined;
      const hasQuote = VALUE_QUOTE[locale] !== undefined;
      expect(hasPoints !== hasQuote, `${locale} has both or neither`).toBe(true);
    }
    expect(Object.keys(VALUE_QUOTE)).toEqual(['en']);
  });

  /**
   * The quotation is on all three English tabs, because the hero is shared, and
   * exactly once on each. It used to be the prose of en.md, which is on one
   * page only; that file holds no prose now, so a second copy would mean the
   * Markdown had it back.
   */
  it.each(VALUES_TABS)('prints the English quotation once on the %s tab', (tab) => {
    const html = readFileSync(pageFor('en', tab), 'utf8');
    const quote = VALUE_QUOTE.en!;

    // The figure, not every blockquote on the page: the 左右大測驗 prose quotes
    // things of its own.
    expect(html.match(/<figure class="values-quote">/g) ?? [], 'figure count').toHaveLength(1);

    const text = html.replace(/<[^>]+>/g, '');
    expect(text.split(quote.text).length - 1, 'the quotation is printed twice').toBe(1);
    expect(text.split(quote.source.label).length - 1, 'the attribution is printed twice').toBe(1);
  });

  /** A quotation is not a heading, and the attribution is not one either. */
  it('marks the quotation up as a blockquote with a figcaption, not a heading', () => {
    const html = readFileSync(pageFor('en', 'values'), 'utf8');
    const figure = html.match(/<figure class="values-quote">[\s\S]*?<\/figure>/)?.[0] ?? '';
    expect(figure, 'no values-quote figure').not.toBe('');
    expect(figure).toContain('<blockquote><p>');
    expect(figure).toContain('<figcaption>');
    expect(figure, 'the quotation carries a heading').not.toMatch(/<h[1-6][ >]/);
  });

  /** The source link still works, and it opens the way every off-site link does. */
  it('links the source off-site, in a new tab, with the ↗', () => {
    const html = readFileSync(pageFor('en', 'values'), 'utf8');
    const figure = html.match(/<figure class="values-quote">[\s\S]*?<\/figure>/)?.[0] ?? '';
    const link = figure.match(/<a [^>]*>/)?.[0] ?? '';

    expect(link).toContain(`href="${VALUE_QUOTE.en!.source.href}"`);
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
    expect(figure, 'the link has no external-link icon').toContain('class="ext-icon"');
  });

  /**
   * And the hero stops at the three tabs. A reader who opened one day's news
   * must not have to scroll past the section's slogan to reach it, and the year
   * pages are archives, not the section's front.
   */
  const notHero = LOCALES.flatMap((locale) => [
    { locale, page: `${locale}/daily-news/2026-08-10/`, kind: 'a day page' },
    { locale, page: `${locale}/daily-news/2023/`, kind: 'a year page' },
    { locale, page: `${locale}/articles/2021-01-21-us-policy-unchanged/`, kind: 'an article' },
  ]);

  it.each(notHero)('puts no hero on $kind ($page)', ({ locale, page }) => {
    const html = readFileSync(`${distDir}${page}index.html`, 'utf8');
    expect(html, 'the page is not there').not.toBe('');
    expect(html, `${page} carries the hero`).not.toContain('class="values-hero"');
    expect(html, `${page} carries the slogan`).not.toContain('class="slogan');
    for (const line of SLOGANS[locale].bridge) {
      expect(html.includes(line), `${page} carries a slogan bridge line`).toBe(false);
    }
    for (const line of expectedPoints(locale)) {
      expect(html.includes(line), `${page} carries a value bullet`).toBe(false);
    }
    const quote = VALUE_QUOTE[locale];
    if (quote) {
      expect(html.includes(quote.text), `${page} carries the quotation`).toBe(false);
      expect(html, `${page} carries the quotation block`).not.toContain('class="values-quote"');
    }
    // It is still inside the section, so it still carries the strip.
    expect(stripOf(html), `${page} lost its tab strip`).not.toBe('');
  });

  /**
   * The quiz page keeps its own long heading, and no page anywhere calls it
   * 左右大論壇 — the old title was the name of a different thing.
   */
  it('heads the quiz page with 你是左派還是右派？大測驗', () => {
    const html = readFileSync(pageFor('zh-tw', 'leftOrRight'), 'utf8');
    const h1s = html.match(/<h1[ >][\s\S]*?<\/h1>/g) ?? [];
    expect(h1s).toHaveLength(1);
    expect(h1s[0].replace(/<[^>]+>/g, '').trim()).toBe('你是左派還是右派？大測驗');
    expect(html).not.toContain('左右大論壇');
  });

  /** The old URL still works, and the directory it used to live at is gone. */
  it('redirects LeftorRight.html and no longer builds forum/', () => {
    const redirect = readFileSync(`${distDir}LeftorRight.html`, 'utf8');
    expect(redirect).toContain('/zh-tw/left-or-right/');
    expect(existsSync(`${distDir}zh-tw/forum/`)).toBe(false);
  });
});
