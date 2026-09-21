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

  /** The first tab and the header item open the same page, so they must read
   * the same; a reader who sees two names for one page sees two pages. */
  it('names the section the way the site header names it', () => {
    for (const locale of LOCALES) {
      const item = SITE_NAV[locale].find((i) => i.href === VALUES_TAB_PATH.values);
      expect(item, `${locale} has no 保守價值 nav item`).toBeTruthy();
      expect(item!.label, `${locale} header label`).toBe(VALUES_SECTION_LABEL[locale]);
      expect(VALUES_TAB_LABEL.values[locale], `${locale} first tab`).toBe(
        VALUES_SECTION_LABEL[locale],
      );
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
