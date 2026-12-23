import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  aboutBreadcrumb,
  articleBreadcrumb,
  buildBreadcrumb,
  dailyNewsBreadcrumb,
  eventBreadcrumb,
  pathLabel,
  valuesBreadcrumb,
  type Crumb,
} from '../src/lib/breadcrumb';
import { SITE_NAV } from '../src/lib/site-nav';
import { TAB_LABEL } from '../src/lib/about-tabs';
import { VALUES_TAB_LABEL } from '../src/lib/values-tabs';
import { LOCALES, type Locale } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/** The trail as a person reads it, which is what the examples in the plan are. */
const text = (crumbs: readonly Crumb[]) => crumbs.map((c) => c.label).join(' › ');

describe('the label a crumb gets', () => {
  /**
   * The point of the module. Every crumb that names a section or a tab reads
   * its text out of the navigation's own table, so the breadcrumb and the
   * header can never disagree about what a section is called.
   */
  it('takes a section name from SITE_NAV, in every locale', () => {
    for (const locale of LOCALES) {
      for (const item of SITE_NAV[locale]) {
        expect(pathLabel(item.href, locale), `${locale} ${item.href}`).toBe(item.label);
      }
    }
  });

  it('takes a tab name from the tab tables, in every locale', () => {
    for (const locale of LOCALES) {
      expect(pathLabel('about/roster/', locale)).toBe(TAB_LABEL.roster[locale]);
      expect(pathLabel('about/publications/', locale)).toBe(TAB_LABEL.publications[locale]);
      expect(pathLabel('conservative-values/left-or-right/', locale))
        .toBe(VALUES_TAB_LABEL.leftOrRight[locale]);
      expect(pathLabel('conservative-values/daily-news/', locale))
        .toBe(VALUES_TAB_LABEL.dailyNews[locale]);
    }
  });

  /**
   * `about/` is in two tables: it is the 關於本會 nav item and it is the 大事紀
   * tab. A trail walks down from the home page through the sections, so the
   * section's name is the right word, and SITE_NAV is consulted first.
   */
  it('calls about/ by the name the main menu gives it', () => {
    for (const locale of LOCALES) {
      expect(pathLabel('about/', locale)).toBe(SITE_NAV[locale][3].label);
    }
  });

  it('knows no label for a path no table lists', () => {
    expect(pathLabel('events/2026-05-02-digital-platform-anti-fraud-forum/', 'zh-tw'))
      .toBeUndefined();
    expect(pathLabel('domestic/2023/', 'zh-tw')).toBeUndefined();
    expect(pathLabel('', 'zh-tw')).toBeUndefined();
  });
});

describe('buildBreadcrumb', () => {
  it('starts every trail at the home page, linked', () => {
    const crumbs = buildBreadcrumb('zh-tw', ['about/', 'about/roster/']);
    expect(crumbs[0]).toEqual({ path: '', label: '首頁' });
  });

  /** The page you are on is not a link to itself. */
  it('leaves the last crumb with no path', () => {
    const crumbs = buildBreadcrumb('zh-tw', ['about/', 'about/roster/']);
    expect(crumbs.at(-1)).toEqual({ label: '福和會成員' });
    for (const crumb of crumbs.slice(0, -1)) expect(crumb.path).toBeDefined();
  });

  /**
   * A label that no table knows has to be a build error. If it silently fell
   * back to the raw path, or to an empty crumb, the first thing anyone would do
   * is type the label in here — and then there would be two copies of 國內活動.
   */
  it('throws on a path no navigation table knows', () => {
    expect(() => buildBreadcrumb('zh-tw', ['domestic/2023/'])).toThrow(/No navigation table/);
  });

  it('takes a year or a title as given, since no table can know them', () => {
    const crumbs = buildBreadcrumb('zh-tw', [
      'domestic/',
      { path: 'domestic/2023/', label: '2023' },
      { label: '福和會2023國安論壇' },
    ]);
    expect(text(crumbs)).toBe('首頁 › 國內活動 › 2023 › 福和會2023國安論壇');
  });
});

describe('the trail each kind of page gets', () => {
  /** The three examples the plan spells out, verbatim. */
  it('matches the plan\'s examples', () => {
    expect(
      text(eventBreadcrumb('zh-tw', {
        section: 'domestic', year: '2023', newest: false, title: '福和會2023國安論壇',
      })),
    ).toBe('首頁 › 國內活動 › 2023 › 福和會2023國安論壇');

    expect(text(dailyNewsBreadcrumb('zh-tw', { year: '2026', newest: true, date: '2026-08-10' })))
      .toBe('首頁 › 保守價值 › 十分鐘知天下 › 2026 › 2026年8月10日');

    expect(text(aboutBreadcrumb('zh-tw', 'roster'))).toBe('首頁 › 關於本會 › 福和會成員');
  });

  it('builds a year archive trail', () => {
    expect(text(eventBreadcrumb('zh-tw', { section: 'international', year: '2019', newest: false })))
      .toBe('首頁 › 國際交流 › 2019');
  });

  /**
   * The newest year of a section has no /<section>/<year>/ page — /<section>/
   * is its page — so its crumb links one level up rather than at a URL that was
   * never built.
   */
  it('links the newest year at the section itself', () => {
    const newest = eventBreadcrumb('zh-tw', {
      section: 'domestic', year: '2026', newest: true, title: '某活動',
    });
    expect(newest[2]).toEqual({ path: 'domestic/', label: '2026' });

    const older = eventBreadcrumb('zh-tw', {
      section: 'domestic', year: '2023', newest: false, title: '某活動',
    });
    expect(older[2]).toEqual({ path: 'domestic/2023/', label: '2023' });
  });

  it('does the same for the newest year of 十分鐘知天下', () => {
    expect(dailyNewsBreadcrumb('zh-tw', { year: '2026', newest: true })[3])
      .toEqual({ label: '2026' });
    expect(dailyNewsBreadcrumb('zh-tw', { year: '2026', newest: true, date: '2026-08-10' })[3])
      .toEqual({ path: 'conservative-values/daily-news/', label: '2026' });
    expect(dailyNewsBreadcrumb('zh-tw', { year: '2023', date: '2023-03-01' })[3])
      .toEqual({ path: 'conservative-values/daily-news/2023/', label: '2023' });
  });

  it('builds the archive index and the two other 保守價值 tabs', () => {
    expect(text(dailyNewsBreadcrumb('zh-tw'))).toBe('首頁 › 保守價值 › 十分鐘知天下');
    expect(text(valuesBreadcrumb('zh-tw', 'leftOrRight'))).toBe('首頁 › 保守價值 › 左右大測驗');
  });

  /**
   * An article hangs off the section's first tab, not off a tab of its own: the
   * 保守觀點 list that links to it is on the conservative-values page, which is
   * also why the article's tab strip marks 保守價值.
   */
  it('builds an article trail with no tab in the middle', () => {
    expect(text(articleBreadcrumb('zh-tw', '美國政策不變'))).toBe('首頁 › 保守價值 › 美國政策不變');
  });

  it('translates every trail, and gives every locale the same shape', () => {
    expect(text(aboutBreadcrumb('ja', 'roster'))).toBe('ホーム › 当会について › 会員');
    expect(text(aboutBreadcrumb('en', 'publications'))).toBe('Home › About › Publications');
    expect(text(dailyNewsBreadcrumb('en', { year: '2023', date: '2023-03-01' })))
      .toBe('Home › Values › 十分鐘知天下 › 2023 › 1 March 2023');

    const shape = (locale: Locale) =>
      eventBreadcrumb(locale, { section: 'domestic', year: '2023', newest: false, title: 'x' })
        .map((c) => c.path);
    for (const locale of LOCALES) expect(shape(locale)).toEqual(shape('zh-tw'));
  });

  /** Nothing in a trail may be blank: a blank crumb is an unclickable gap. */
  it('gives every crumb a label, in every locale', () => {
    for (const locale of LOCALES) {
      const trails = [
        eventBreadcrumb(locale, { section: 'domestic', year: '2023', newest: false, title: 't' }),
        aboutBreadcrumb(locale, 'roster'),
        aboutBreadcrumb(locale, 'publications'),
        valuesBreadcrumb(locale, 'leftOrRight'),
        dailyNewsBreadcrumb(locale, { year: '2023', date: '2023-03-01' }),
        articleBreadcrumb(locale, 't'),
      ];
      for (const trail of trails) {
        for (const crumb of trail) expect(crumb.label.trim(), `${locale}`).not.toBe('');
        // Only the last crumb is plain text.
        expect(trail.filter((c) => c.path === undefined)).toHaveLength(1);
        expect(trail.at(-1)!.path).toBeUndefined();
      }
    }
  });
});

// Skipped when dist/ doesn't exist, matching tests/legacy-map.test.ts.
describe.skipIf(!existsSync(distDir))('dist/ output (requires a prior `npm run build`)', () => {
  /** The trail as the built page carries it: the labels, in order. */
  const trail = (page: string) => {
    const html = readFileSync(`${distDir}${page}`, 'utf8');
    const nav = html.match(/<nav class="breadcrumb"[\s\S]*?<\/nav>/)?.[0];
    if (!nav) return null;
    return [...nav.matchAll(/<li[^>]*>(?:<a[^>]*>)?([^<]*)/g)].map((m) => m[1]);
  };

  const cases: Array<[string, string[]]> = [
    ['zh-tw/events/2026-05-02-digital-platform-anti-fraud-forum/index.html',
      ['首頁', '國內活動', '2026', '數位平台反詐欺治理國是論壇']],
    ['zh-tw/domestic/2023/index.html', ['首頁', '國內活動', '2023']],
    ['zh-tw/about/roster/index.html', ['首頁', '關於本會', '福和會成員']],
    ['zh-tw/about/publications/index.html', ['首頁', '關於本會', '出版品']],
    ['zh-tw/conservative-values/left-or-right/index.html', ['首頁', '保守價值', '左右大測驗']],
    ['zh-tw/conservative-values/daily-news/index.html', ['首頁', '保守價值', '十分鐘知天下']],
    ['zh-tw/conservative-values/daily-news/2023/index.html',
      ['首頁', '保守價值', '十分鐘知天下', '2023']],
    ['zh-tw/conservative-values/daily-news/2026-08-10/index.html',
      ['首頁', '保守價值', '十分鐘知天下', '2026', '2026年8月10日']],
    ['ja/about/roster/index.html', ['ホーム', '当会について', '会員']],
    ['en/domestic/2023/index.html', ['Home', 'Domestic', '2023']],
  ];

  it.each(cases)('%s shows %j', (page, expected) => {
    expect(trail(page)).toEqual(expected);
  });

  /** A top-level page is already the top; it gets no trail at all. */
  const topLevel = [
    'zh-tw/index.html',
    'zh-tw/conservative-values/index.html',
    'zh-tw/domestic/index.html',
    'zh-tw/international/index.html',
    'en/index.html',
  ];

  it.each(topLevel)('%s has no breadcrumb', (page) => {
    expect(trail(page)).toBeNull();
  });

  // 關於本會 is the exception: all three tabs carry the trail, so the head
  // band stands at the same height on each of them.
  it('the first 關於本會 tab has a short trail', () => {
    expect(trail('zh-tw/about/index.html')).toEqual(['首頁', '關於本會']);
    expect(trail('en/about/index.html')).toEqual(['Home', 'About']);
  });

  /** The current page is plain text with aria-current, never a link. */
  it('never links the last crumb', () => {
    for (const [page] of cases) {
      const html = readFileSync(`${distDir}${page}`, 'utf8');
      const nav = html.match(/<nav class="breadcrumb"[\s\S]*?<\/nav>/)![0];
      expect(nav, page).toContain('<li aria-current="page">');
      expect(nav.match(/<li aria-current="page">/g), page).toHaveLength(1);
      expect(nav, page).toMatch(/<li aria-current="page">[^<]+<\/li>/);
    }
  });

  /** Ordered list inside a labelled nav, as the plan asks. */
  it('marks the trail up as a labelled nav around an ol', () => {
    const html = readFileSync(`${distDir}zh-tw/about/roster/index.html`, 'utf8');
    expect(html).toMatch(/<nav class="breadcrumb" aria-label="目前位置"><ol>/);
  });
});
