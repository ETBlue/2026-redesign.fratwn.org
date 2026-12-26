import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  VALUES_TABS,
  VALUES_TAB_LABEL,
  VALUES_TAB_PATH,
  VALUES_SECTION_LABEL,
  VALUES_SECTION_PATH,
  VALUES_TAB_TABLE,
  type ValuesTab,
} from '../src/lib/values-tabs';
import { ABOUT_TAB_TABLE } from '../src/lib/about-tabs';
import { VALUE_POINTS, VALUE_POINTS_EN_DRAFT, VALUE_QUOTE } from '../src/lib/value-points';
import { HOME_SEATS } from '../src/lib/round-table';
import { SLOGANS } from '../src/lib/slogan';
import type { TabTable } from '../src/lib/tab-strip';
import { SITE_NAV, SECTION_PATHS, isCurrentSection } from '../src/lib/site-nav';
import { DAILY_NEWS_PATH, dayPath, yearPath } from '../src/lib/daily-news';
import { articlePath } from '../src/lib/slugs';
import { LOCALES, type Locale } from '../src/lib/locale';

import { MORE, moreOf } from '../src/lib/home';
import { BUILT } from './built-site';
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
  it('lists the values, the opinion list, the quiz and the archive, in that order', () => {
    expect(VALUES_TABS).toEqual(['values', 'opinions', 'leftOrRight', 'dailyNews']);
  });

  /**
   * The three paths nest, the way 關於本會's already did (decision 31). The quiz
   * and the archive sat at the top level until then, and SECTION_PATHS in
   * site-nav.ts was what told the header they were in this section. They are
   * under the section's own path now, so the header's prefix rule finds them and
   * that table is empty — which the next test checks.
   */
  it('nests every page of the section under conservative-values/', () => {
    expect(VALUES_TAB_PATH).toEqual({
      values: 'conservative-values/',
      opinions: 'conservative-values/opinions/',
      leftOrRight: 'conservative-values/left-or-right/',
      dailyNews: 'conservative-values/daily-news/',
    });
    for (const tab of VALUES_TABS) {
      expect(VALUES_TAB_PATH[tab].startsWith(VALUES_SECTION_PATH), `${tab} is outside the section`)
        .toBe(true);
    }
  });

  /** The two other page kinds of the section nest as well. */
  it('nests the day pages, the year pages and the statements too', () => {
    expect(DAILY_NEWS_PATH).toBe('conservative-values/daily-news/');
    expect(dayPath('2026-08-10')).toBe('conservative-values/daily-news/2026-08-10/');
    expect(yearPath(2023)).toBe('conservative-values/daily-news/2023/');
    expect(articlePath({ id: '20210121', date: '2021-01-21', slug: 'us-policy-unchanged' }))
      .toBe('conservative-values/articles/2021-01-21-us-policy-unchanged/');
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
   * 保守價值 and 保守觀點 are two pages. The first tab has the section's own
   * name; the second has 福和會's own heading over the list on the legacy pages.
   */
  it('labels the first tab with the section name and the second 保守觀點', () => {
    expect(VALUES_TAB_LABEL.values).toEqual(VALUES_SECTION_LABEL);
    expect(VALUES_TAB_LABEL.opinions).toEqual({
      'zh-tw': '保守觀點',
      ja: '保守観点',
      en: 'FRA Points of View',
    });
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
    for (const tab of VALUES_TABS) {
      expect(isCurrentSection(VALUES_TAB_PATH[tab], VALUES_TAB_PATH.values), `${tab}`).toBe(true);
    }
    // And it needs no help from SECTION_PATHS any more: every path is under the
    // section's own href, so the prefix rule alone is enough (decision 31).
    expect(SECTION_PATHS[VALUES_TAB_PATH.values]).toBeUndefined();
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

  it.each(cases)('shows all four tabs on $locale $tab', ({ locale, tab }) => {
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
   * carries the strip with 十分鐘知天下 marked. 2,224 days x 3 locales, one
   * sample each.
   */
  it.each(LOCALES)('a %s day page has the trail through 十分鐘知天下, and no submenu', (locale) => {
    const html = readFileSync(`${distDir}${locale}/${dayPath('2026-08-10')}index.html`, 'utf8');
    expect(stripOf(html), 'a day page has the tab strip').toBe('');
    const trail = html.match(/<nav class="breadcrumb"[\s\S]*?<\/nav>/)?.[0] ?? '';
    expect(trail).toContain(`>${VALUES_TAB_LABEL.dailyNews[locale]}</a>`);
    expect(trail).toContain(`>${VALUES_SECTION_LABEL[locale]}</a>`);
  });


  /** The six points at the table, one string per <li>, with the <strong> tags removed. */
  const heroPoints = (html: string) => {
    const list = html.match(/<ul class="home-points"[\s\S]*?<\/ul>/)?.[0] ?? '';
    return [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
  };

  /**
   * What the data says those lines are, as plain text: the organisation's own
   * wording in zh-tw and ja, the draft translation in en (Q7 in
   * docs/open-questions.md).
   */
  const expectedPoints = (locale: Locale) =>
    (VALUE_POINTS[locale] ?? VALUE_POINTS_EN_DRAFT).map((point) =>
      point.map((run) => (typeof run === 'string' ? run : run.strong)).join(''),
    );

  /**
   * Each page's own hero, above the tab strip. Owner decision 30 created it as
   * one shared block; decision 31 made it one hero per page, holding that page's
   * own h1 and its own opening prose.
   */
  it.each(cases)('gives $locale $tab one hero of its own, under the submenu', ({ locale, tab }) => {
    const html = readFileSync(pageFor(locale, tab), 'utf8');
    // 保守觀點 and 十分鐘知天下 have a head band (title and one line) where the others have the hero.
    const head = tab === 'opinions' || tab === 'dailyNews' ? 'class="band-head"' : 'class="values-hero"';
    expect(html.split(head).length - 1, 'hero count').toBe(1);
    expect(html.indexOf('<nav class="tab-strip"'), 'the submenu is not above the hero')
      .toBeLessThan(html.indexOf(head));
    expect(html.indexOf('<nav class="tab-strip"')).toBeGreaterThan(-1);
    expect(html, 'a tab has a breadcrumb').not.toContain('<nav class="breadcrumb"');
  });

  /**
   * The six bullets are on the landing page only (decision 31), and that page's
   * h1 is the section's own name 保守價值 (decision 32). There is no 11px
   * .values-hero-name label above it.
   *
   * **The slogan is on none of the three.** It moved to 關於本會, where the
   * legacy site had it; tests/slogan.test.ts pins where it went.
   */
  it.each(LOCALES)('introduces the section once, on the %s landing page', (locale) => {
    const html = readFileSync(pageFor(locale, 'values'), 'utf8');
    expect(html.match(/<h1 class="page-title"/g) ?? [], 'page title count').toHaveLength(1);
    expect(html.match(/<h1[ >]/g) ?? [], 'h1 count').toHaveLength(1);
    expect(heroPoints(html), `${locale} bullets`).toEqual(expectedPoints(locale));
    expect(html, 'the old name label is back').not.toContain('values-hero-name');

    for (const tab of VALUES_TABS) {
      const page = readFileSync(pageFor(locale, tab), 'utf8');
      expect(page, `${locale} ${tab} carries the slogan`).not.toContain('class="slogan');
      for (const line of SLOGANS[locale].bridge) {
        expect(page.includes(line), `${locale} ${tab} carries a bridge line`).toBe(false);
      }
      if (tab === 'values') continue;
      expect(heroPoints(page), `${locale} ${tab} repeats the bullets`).toEqual([]);
      expect(page, `${locale} ${tab} repeats the section name label`)
        .not.toContain('values-hero-name');
    }
  });

  /**
   * What each hero holds, and what starts immediately under the strip
   * (decision 31). One check per page, on the halves either side of the strip.
   */
  const halves = (html: string) => {
    // The hero ends where the page's main content starts.
    const at = html.search(/<div class="home-latest values-closing"|<article class="event quiz"/);
    expect(at, 'no main content').toBeGreaterThan(-1);
    return { above: html.slice(0, at), after: html.slice(at) };
  };

  it('moves the 全球保守政黨與組織 prose into the hero, above the strip', () => {
    const { above, after } = halves(readFileSync(pageFor('zh-tw', 'values'), 'utf8'));
    expect(above, 'the prose is not in the hero').toContain('全球保守政黨與組織');
    expect(after, 'the prose is repeated below the strip').not.toContain('全球保守政黨與組織');
    // The row of links to the other three pages closes the page.
    expect(after.startsWith('<div class="home-latest values-closing"'), 'the closing row does not follow the hero')
      .toBe(true);
  });

  /**
   * 保守價值 closes, in every locale, with the newest three of 保守觀點 and of
   * 十分鐘知天下 (the home page's block), then 左右大測驗 as one short item.
   * Each has one "more" link: one visible word, and the name as hidden text.
   */
  it.each(LOCALES)('%s: the 保守價值 page closes with three opinions, three days, the quiz, and three "more" links', (locale) => {
    const html = readFileSync(pageFor(locale, 'values'), 'utf8');
    const closing = html.slice(html.indexOf('<div class="home-latest values-closing"'), html.indexOf('</main>'));
    expect(html.indexOf('<div class="home-latest values-closing"')).toBeGreaterThan(html.indexOf('class="values-table"'));
    // The order: 保守觀點, 十分鐘知天下, 左右大測驗. Each heading is an h2 with the block rule.
    const order = ['opinions', 'dailyNews', 'leftOrRight'] as const;
    expect([...closing.matchAll(/<h2 class="block-title" id="[^"]*">([^<]*)<\/h2>/g)].map((m) => m[1]))
      .toEqual(order.map((tab) => VALUES_TAB_LABEL[tab][locale]));
    expect(closing.match(/<li class="opinion[ "]/g)).toHaveLength(3);
    expect(closing.match(/<li class="home-day"/g)).toHaveLength(3);
    // The "more" links: the same visible word, a different name each, and the right page.
    const more = [...closing.matchAll(/<p class="home-see-all"><a href="([^"]+)">([^<]*)<span class="sr-only">([^<]*)<\/span><\/a><\/p>/g)];
    expect(more.map((m) => m[1])).toEqual(order.map((tab) => `${BUILT.prefix}/${locale}/${VALUES_TAB_PATH[tab]}`));
    expect(more.map((m) => m[2])).toEqual([MORE[locale], MORE[locale], MORE[locale]]);
    expect(more.map((m) => m[3])).toEqual(order.map((tab) => moreOf(locale, VALUES_TAB_LABEL[tab][locale])));
    // No link text repeats a heading.
    for (const tab of order) expect(closing).not.toContain(`>${VALUES_TAB_LABEL[tab][locale]}</a>`);
  });

  it('side by side, the two lists start on one line and the "more" links stand on one base line', () => {
    const css = readFileSync(fileURLToPath(new URL('../src/styles/base.css', import.meta.url)), 'utf8');
    const wide = css.slice(css.indexOf('@media (min-width: 960px) {\n  .home-latest {'));
    const block = wide.slice(0, wide.indexOf('\n}\n'));
    expect(block).toContain('.home-latest-col { display: flex; flex-direction: column; }');
    expect(block).toContain('.home-latest .opinions { padding-block: 0; }');
    expect(block).toContain('.home-latest-col > .home-see-all { margin-top: auto;');
  });

  it('the "more" word and the hidden name, per locale', () => {
    expect(MORE).toEqual({ 'zh-tw': '更多', ja: 'もっと見る', en: 'More' });
    expect(moreOf('zh-tw', '保守觀點')).toBe('保守觀點');
    expect(moreOf('ja', '保守観点')).toBe('：保守観点');
    expect(moreOf('en', 'Left or Right?')).toBe(' Left or Right?');
  });

  it.each(LOCALES)('%s: on the home page no link repeats the heading above it', (locale) => {
    const html = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
    for (const tab of ['opinions', 'dailyNews', 'leftOrRight'] as const) {
      expect(html, tab).not.toContain(`>${VALUES_TAB_LABEL[tab][locale]}</a></p>`);
    }
    expect(html.match(/<p class="home-see-all"><a href="[^"]+">[^<]*<span class="sr-only">[^<]+<\/span><\/a><\/p>/g)).toHaveLength(2);
    expect(html.match(/<p class="home-work-links"><a href="[^"]+">[^<]*<span class="sr-only">[^<]+<\/span><\/a>/g)).toHaveLength(3);
  });

  /**
   * 保守觀點 holds every card of the locale's list, once, in groups by year,
   * with a row of years that has one link per group. Its tab label, its h1
   * and its <title> are the same words.
   */
  it.each(LOCALES)('%s: the 保守觀點 page has the whole list in groups by year', (locale) => {
    const html = readFileSync(pageFor(locale, 'opinions'), 'utf8');
    const yaml = readFileSync(new URL(`../src/content/opinions/${locale}.yaml`, import.meta.url), 'utf8');
    const count = yaml.match(/^  - title:/gm)!.length;
    expect(html.match(/<li class="opinion[ "]/g)).toHaveLength(count);
    const row = html.match(/<nav class="tl-years"[\s\S]*?<\/nav>/)?.[0] ?? '';
    const links = [...row.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    const sections = [...html.matchAll(/<section class="tl-year" id="([^"]+)"/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(1);
    expect(links).toEqual(sections);
    const label = VALUES_TAB_LABEL.opinions[locale];
    expect(html).toContain(`<title>${label} — 福和會</title>`);
    expect(html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1]).toBe(label);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
  });

  /**
   * 十分鐘知天下: the index and a year page have the head band, then the row
   * of years with one year marked as the current page, then the dates by
   * month. The index also shows the newest day under the four area globes.
   * The old banner picture and the description above the years are gone.
   */
  it.each(LOCALES)('%s: the 十分鐘知天下 index has the band, the row of years, the newest day and the dates', (locale) => {
    const html = readFileSync(pageFor(locale, 'dailyNews'), 'utf8');
    const band = html.match(/<header class="band-head">[\s\S]*?<\/header>/)![0];
    expect(band).toContain('>十分鐘知天下</h1>');
    expect(band, 'the short sentence').toContain('每天十分鐘，洞悉國際脈動');
    expect(html).not.toContain('values-banner');
    expect(html).not.toContain('daily-note');
    const row = html.match(/<nav class="tl-years"[\s\S]*?<\/nav>/)![0];
    expect(html.indexOf('<nav class="tl-years"')).toBeGreaterThan(html.indexOf('</header>', html.indexOf('class="band-head"')));
    expect(row.match(/aria-current="page"/g)).toHaveLength(1);
    expect(row).toMatch(/aria-current="page"><span class="tl-years-l" data-year="2026">2026</);
    expect(row).toContain(`href="${BUILT.prefix}/${locale}/conservative-values/daily-news/2023/"`);
    // The newest day: four areas, each with its globe and its name.
    const lead = html.match(/<section class="dn-lead"[\s\S]*?<p class="home-see-all/)![0];
    expect(lead.match(/class="day-area-head"/g)).toHaveLength(4);
    expect(lead.match(/class="area-globe"/g)).toHaveLength(4);
    // Empty alt text: the area's name stands beside the globe.
    expect(lead.match(/<span class="area-globe"[^>]*><img[^>]* alt[ >]/g)).toHaveLength(4);
    expect(lead.match(/<img /g)).toHaveLength(4);
    expect(lead).toMatch(/srcset="[^"]+ 2x/);
    expect(html).toContain(`href="${BUILT.prefix}/${locale}/conservative-values/daily-news/2026-12-25/"`);
    // The dates of the newest year, by month, the newest month first.
    const months = [...html.matchAll(/<h3 class="dn-month-name">([^<]+)</g)].map((m) => m[1]);
    expect(months[0]).toBe(locale === 'en' ? 'Dec' : '12月');
    expect(months).toHaveLength(12);
    if (locale !== 'zh-tw') expect(lead).toContain('lang="zh-Hant"');
  });

  it.each(LOCALES)('%s: a year page of 十分鐘知天下 has the submenu, the band with the year, and that year marked', (locale) => {
    const html = readFileSync(`${distDir}${locale}/${yearPath(2023)}index.html`, 'utf8');
    expect(stripOf(html)).toContain(`aria-current="page">${VALUES_TAB_LABEL.dailyNews[locale]}</a>`);
    expect(html).not.toContain('<nav class="breadcrumb"');
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1].replace(/<[^>]+>/g, '')).toBe('十分鐘知天下 2023');
    const row = html.match(/<nav class="tl-years"[\s\S]*?<\/nav>/)![0];
    expect(row).toMatch(/aria-current="page"><span class="tl-years-l" data-year="2023">2023</);
    expect(html).not.toContain('class="dn-lead"');
    expect(html.match(/<h3 class="dn-month-name">/g)).toHaveLength(12);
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
   * The first tab shows the table of the home hero, from the same component
   * (ValueTable.astro): one picture, six seats, six points, in every locale.
   * It stands under the h1, inside the hero, and before the prose.
   */
  it.each(LOCALES)('%s: the first tab has the table with six seats and six points, the same block as the home hero', (locale) => {
    const html = readFileSync(pageFor(locale, 'values'), 'utf8');
    const block = (page: string) => page.match(/<div class="home-stage has-cards"[\s\S]*?<\/ul>\s*<\/div>\s*<\/div>/)?.[0] ?? '';
    const here = block(html);
    expect(here, 'no table block').not.toBe('');
    expect(html.match(/class="home-stage has-cards"/g)).toHaveLength(1);
    expect(here.match(/class="rt-seat"/g)).toHaveLength(HOME_SEATS);
    expect(here.match(/class="ht-tie"/g)).toHaveLength(HOME_SEATS);
    expect(here.match(/class="ht-num"/g)).toHaveLength(HOME_SEATS);
    expect(heroPoints(html)).toHaveLength(HOME_SEATS);
    // The same markup as on the home page, but for the block's accessible name.
    const strip = (x: string) => x.replace(/ role="group" aria-label="[^"]*"/, '').replace(/ data-astro-[a-z0-9-]+(="[^"]*")?/g, '');
    const home = block(readFileSync(`${distDir}${locale}/index.html`, 'utf8'));
    expect(strip(here)).toBe(strip(home));
    expect(here).toMatch(/^<div class="home-stage has-cards" role="group" aria-label="[^"]+"/);
    // Order: the h1, the table, then the prose or the quotation (ja has neither), then the closing row.
    const at = html.indexOf('class="values-table"');
    expect(at).toBeGreaterThan(html.search(/<h1[ >]/));
    expect(at).toBeLessThan(html.search(/class="event-body"|class="values-quote"|<div class="home-latest values-closing"/));
    // The old plain list is gone.
    expect(html).not.toContain('class="values-points"');
  });

  /**
   * The organisation wrote no English list: legacy/ConserveEN.html carries the
   * Barry Goldwater quotation. The English page keeps the quotation, and its
   * table shows the draft translation of the six points.
   */
  it('gives the English hero the quotation, and the draft points at the table', () => {
    expect(VALUE_POINTS.en).toBeUndefined();
    expect(VALUE_QUOTE.en).toBeDefined();
    const html = readFileSync(pageFor('en', 'values'), 'utf8');
    expect(html).toContain('class="values-hero"');
    expect(html).toContain('class="values-quote"');
    expect(heroPoints(html)).toEqual(VALUE_POINTS_EN_DRAFT.map((p) => p.map((r) => (typeof r === 'string' ? r : r.strong)).join('')));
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
  it('prints the English quotation once, on the landing page only', () => {
    const html = readFileSync(pageFor('en', 'values'), 'utf8');
    const quote = VALUE_QUOTE.en!;

    // The figure, not every blockquote on the page: the 左右大測驗 prose quotes
    // things of its own.
    expect(html.match(/<figure class="values-quote">/g) ?? [], 'figure count').toHaveLength(1);

    const text = html.replace(/<[^>]+>/g, '');
    expect(text.split(quote.text).length - 1, 'the quotation is printed twice').toBe(1);
    expect(text.split(quote.source.label).length - 1, 'the attribution is printed twice').toBe(1);

    // It is the section introducing itself, so the other two English pages do
    // not repeat it (decision 31).
    for (const tab of ['leftOrRight', 'dailyNews'] as const) {
      const other = readFileSync(pageFor('en', tab), 'utf8');
      expect(other, `en ${tab} carries the quotation block`).not.toContain('class="values-quote"');
      expect(other.replace(/<[^>]+>/g, ''), `en ${tab} carries the quotation`)
        .not.toContain(quote.text);
    }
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
   * And the hero stops at the tabs. A reader who opened one day's news must
   * not have to scroll past the section's slogan to reach it.
   */
  const notHero = LOCALES.flatMap((locale) => [
    { locale, page: `${locale}/${dayPath('2026-08-10')}`, kind: 'a day page' },
    {
      locale,
      page: `${locale}/${articlePath({ id: '20210121', date: '2021-01-21', slug: 'us-policy-unchanged' })}`,
      kind: 'an article',
    },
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
    // It is not an item of the submenu, so it carries the breadcrumb, not the strip.
    expect(stripOf(html), `${page} has the tab strip`).toBe('');
    expect(html, `${page} lost its breadcrumb`).toContain('<nav class="breadcrumb"');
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
    expect(redirect).toContain('/zh-tw/conservative-values/left-or-right/');
    expect(existsSync(`${distDir}zh-tw/forum/`)).toBe(false);
  });
});
