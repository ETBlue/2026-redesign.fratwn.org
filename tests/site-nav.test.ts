import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SITE_NAV, SECTION_PATHS, isCurrentSection } from '../src/lib/site-nav';
import { LOCALES, type Locale } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * The header marks the section you are in. The interesting half of that rule is
 * everything it must *not* mark: it is a prefix match, and a prefix match that
 * is one character too loose lights up every item on every page — which reads,
 * at a glance, exactly like a header that works.
 */

/** Every nav item whose section the given path is inside. */
const matches = (path: string, locale: Locale) =>
  SITE_NAV[locale].filter((i) => isCurrentSection(path, i.href)).map((i) => i.href);

describe('the section the header marks', () => {
  const inside: Array<[string, string]> = [
    // A section's own landing page.
    ['about/', 'about/'],
    ['conservative-values/', 'conservative-values/'],
    ['domestic/', 'domestic/'],
    ['international/', 'international/'],
    // A sub-page still marks the section it is under: a tab of 關於本會…
    ['about/roster/', 'about/'],
    ['about/publications/', 'about/'],
    // …and a year archive of an event section.
    ['domestic/2023/', 'domestic/'],
    ['international/2019/', 'international/'],
    // 保守價值 owns three paths that do not start with its own href, so they
    // come from SECTION_PATHS rather than from the plain prefix rule: the two
    // other tabs of its strip, the 2,087 day pages under one of them, and the
    // 保守觀點 statements.
    ['left-or-right/', 'conservative-values/'],
    ['daily-news/', 'conservative-values/'],
    ['daily-news/2026-08-10/', 'conservative-values/'],
    ['articles/', 'conservative-values/'],
    ['articles/2021-01-21-us-policy-unchanged/', 'conservative-values/'],
  ];

  it.each(inside)('marks %s as being in %s', (path, href) => {
    for (const locale of LOCALES) {
      expect(matches(path, locale), `${locale} ${path}`).toEqual([href]);
    }
  });

  /**
   * Nothing in the nav points at these, so nothing may be marked. An event page
   * cannot tell from its own path whether it is 國內活動 or 國際交流 — the
   * section is in its event.yaml, which the header never sees.
   *
   * `forum/` is here because it is gone: the quiz moved to `left-or-right/` in
   * Task 8, and the old path must not light anything.
   */
  const outside = ['', 'forum/', 'events/2026-05-02-digital-platform-anti-fraud-forum/', 'events/2018-12-10-founding-press-conference/'];

  it.each(outside)('marks nothing on %s', (path) => {
    for (const locale of LOCALES) {
      expect(matches(path, locale), `${locale} ${path || '(home)'}`).toEqual([]);
    }
  });

  /** The home page is the whole-site case of the above: one blank path, four unmarked items. */
  it('leaves the home page with no section marked', () => {
    for (const locale of LOCALES) expect(matches('', locale)).toHaveLength(0);
  });

  /**
   * The two ways a prefix match goes wrong, tested against the rule directly
   * rather than through the nav, because neither can be reached from today's
   * four items — which is exactly why they would survive a review.
   */
  it('never matches an empty href, which is a prefix of everything', () => {
    for (const path of ['', 'about/', 'domestic/2023/', 'events/2026-05-02-digital-platform-anti-fraud-forum/']) {
      expect(isCurrentSection(path, '')).toBe(false);
    }
  });

  /**
   * The extra paths go through the same segment-boundary rule as an item's own
   * href. A section that claimed `articles` without the slash would claim a
   * future `articles-archive/` as well.
   */
  it('matches the extra section paths at segment boundaries too', () => {
    for (const extra of Object.values(SECTION_PATHS).flat()) {
      expect(extra.endsWith('/'), `${extra} needs a trailing slash`).toBe(true);
    }
    expect(isCurrentSection('daily-news-archive/', 'conservative-values/')).toBe(false);
    expect(isCurrentSection('articles-archive/', 'conservative-values/')).toBe(false);
    expect(isCurrentSection('left-or-right-2/', 'conservative-values/')).toBe(false);
  });

  /**
   * No path may belong to two sections. Every extra path is checked against
   * every *other* nav item, which is the failure this table could introduce.
   */
  it('gives every extra path to exactly one section', () => {
    const hrefs = SITE_NAV['zh-tw'].map((i) => i.href);
    for (const [owner, extras] of Object.entries(SECTION_PATHS)) {
      expect(hrefs, `${owner} is not a nav item`).toContain(owner);
      for (const extra of extras) {
        const owners = hrefs.filter((href) => isCurrentSection(extra, href));
        expect(owners, `${extra} is claimed by ${owners.join(', ')}`).toEqual([owner]);
      }
    }
  });

  it('matches whole path segments, not bare string prefixes', () => {
    expect(isCurrentSection('domestic-news/', 'domestic/')).toBe(false);
    expect(isCurrentSection('aboutus/', 'about/')).toBe(false);
    expect(isCurrentSection('conservative-values-2/', 'conservative-values/')).toBe(false);
    // And the same for an href that arrived without its trailing slash, which
    // is where a plain startsWith would quietly claim the sibling section.
    expect(isCurrentSection('domestic-news/', 'domestic')).toBe(false);
    expect(isCurrentSection('domestic/2023/', 'domestic')).toBe(true);
  });

  /** At most one item can ever be marked; two marked tabs is the same bug, halfway. */
  it('marks at most one item for any path', () => {
    const paths = [
      ...inside.map(([p]) => p),
      ...outside,
      'about/roster/deep/',
      'domestic/2023/something/',
      'daily-news/2026-08-10/',
      'articles/2021-01-21-us-policy-unchanged/',
      'left-or-right/',
    ];
    for (const locale of LOCALES) {
      for (const path of paths) {
        expect(matches(path, locale).length, `${locale} ${path}`).toBeLessThanOrEqual(1);
      }
    }
  });

  /** Paths are locale-relative, so the three navs must agree on every one of them. */
  it('resolves every path identically in all three locales', () => {
    for (const path of [...inside.map(([p]) => p), ...outside]) {
      const [first, ...rest] = LOCALES.map((l) => matches(path, l));
      for (const other of rest) expect(other).toEqual(first);
    }
  });

  it('gives every locale the same four hrefs, in the same order', () => {
    const hrefs = SITE_NAV['zh-tw'].map((i) => i.href);
    for (const locale of LOCALES) {
      expect(SITE_NAV[locale].map((i) => i.href)).toEqual(hrefs);
      for (const item of SITE_NAV[locale]) {
        expect(item.label.trim(), `${locale} ${item.href} label`).not.toBe('');
        // The trailing slash is what makes the prefix match land on a segment
        // boundary; an item added without one would match its own siblings.
        expect(item.href.endsWith('/'), `${locale} ${item.href} needs a trailing slash`).toBe(true);
      }
    }
  });
});

// Skipped when dist/ doesn't exist, matching tests/legacy-map.test.ts.
describe.skipIf(!existsSync(distDir))('dist/ output (requires a prior `npm run build`)', () => {
  const header = (page: string) => {
    const html = readFileSync(`${distDir}${page}`, 'utf8');
    const found = html.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0];
    expect(found, `${page} has no site header`).toBeTruthy();
    return found!;
  };

  /**
   * Two copies of the nav ship on every page — the wide row and the narrow
   * <details> disclosure — and they are generated from one array precisely so
   * they cannot disagree. Two marks, therefore, not one.
   *
   * The language switcher is in this header too and marks its own current
   * language with aria-current="true"; only "page" is counted.
   */
  const marked = (page: string) => {
    const h = header(page);
    const labels = [...h.matchAll(/aria-current="page"[^>]*>([^<]*)<\/a>/g)].map((m) => m[1]);
    expect(h.match(/aria-current="page"/g) ?? [], `${page} marks`).toHaveLength(labels.length);
    return labels;
  };

  const cases: Array<[string, string[]]> = [
    ['zh-tw/index.html', []],
    ['zh-tw/about/index.html', ['關於本會', '關於本會']],
    ['zh-tw/about/roster/index.html', ['關於本會', '關於本會']],
    ['zh-tw/about/publications/index.html', ['關於本會', '關於本會']],
    ['zh-tw/conservative-values/index.html', ['保守價值', '保守價值']],
    ['zh-tw/domestic/index.html', ['國內活動', '國內活動']],
    ['zh-tw/domestic/2023/index.html', ['國內活動', '國內活動']],
    ['zh-tw/international/index.html', ['國際交流', '國際交流']],
    ['zh-tw/left-or-right/index.html', ['保守價值', '保守價值']],
    ['zh-tw/daily-news/index.html', ['保守價值', '保守價值']],
    ['zh-tw/daily-news/2026-08-10/index.html', ['保守價值', '保守價值']],
    ['zh-tw/articles/2021-01-21-us-policy-unchanged/index.html', ['保守價值', '保守價值']],
    ['ja/daily-news/2026-08-10/index.html', ['保守的価値', '保守的価値']],
    ['en/left-or-right/index.html', ['Values', 'Values']],
    ['zh-tw/events/2026-05-02-digital-platform-anti-fraud-forum/index.html', []],
    ['ja/about/roster/index.html', ['当会について', '当会について']],
    ['en/domestic/2023/index.html', ['Domestic', 'Domestic']],
    ['en/index.html', []],
  ];

  it.each(cases)('%s marks %j in both copies of the nav', (page, expected) => {
    expect(marked(page)).toEqual(expected);
  });
});
