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
    // 保守價值's other pages. They sat at the top level until decision 31 and
    // needed SECTION_PATHS to be found; they nest now, so the same prefix rule
    // that marks about/roster/ marks them: the two other tabs of its strip, the
    // 2,087 day pages and the year archives under one of them, and the 保守觀點
    // statements.
    ['conservative-values/left-or-right/', 'conservative-values/'],
    ['conservative-values/daily-news/', 'conservative-values/'],
    ['conservative-values/daily-news/2023/', 'conservative-values/'],
    ['conservative-values/daily-news/2026-08-10/', 'conservative-values/'],
    ['conservative-values/articles/', 'conservative-values/'],
    ['conservative-values/articles/2021-01-21-us-policy-unchanged/', 'conservative-values/'],
  ];

  it.each(inside)('marks %s as being in %s', (path, href) => {
    for (const locale of LOCALES) {
      expect(matches(path, locale), `${locale} ${path}`).toEqual([href]);
    }
  });

  /**
   * An event page's path says nothing, so the page says it: the route reads
   * `section` out of event.yaml and hands it to the header. A stated section
   * wins outright and the path is not consulted, so exactly one item is marked.
   */
  it('marks the section an event page states, whatever its path says', () => {
    for (const locale of LOCALES) {
      const event = 'events/2026-05-02-digital-platform-anti-fraud-forum/';
      expect(SITE_NAV[locale].filter((i) => isCurrentSection(event, i.href, 'domestic/'))
        .map((i) => i.href)).toEqual(['domestic/']);
      expect(SITE_NAV[locale].filter((i) => isCurrentSection(event, i.href, 'international/'))
        .map((i) => i.href)).toEqual(['international/']);
    }
  });

  it('marks nothing when the stated section is not a nav item', () => {
    for (const href of SITE_NAV['zh-tw'].map((i) => i.href)) {
      expect(isCurrentSection('events/x/', href, 'nonsense/')).toBe(false);
    }
  });

  /**
   * An empty section is the same as none at all, so a page that passes the
   * empty string still gets the path rule rather than a blank header.
   */
  it('falls back to the path when no section is stated', () => {
    expect(isCurrentSection('about/roster/', 'about/', undefined)).toBe(true);
    expect(isCurrentSection('about/roster/', 'about/', '')).toBe(true);
  });

  /**
   * A stated section replaces the path rule, it does not add to it. Otherwise a
   * day page that stated 國內活動 would mark two items.
   */
  it('lets a stated section override what the path would say', () => {
    const day = 'conservative-values/daily-news/2026-08-10/';
    expect(isCurrentSection(day, 'conservative-values/', 'domestic/')).toBe(false);
    expect(isCurrentSection(day, 'domestic/', 'domestic/')).toBe(true);
  });

  /**
   * Nothing in the nav points at these, so nothing may be marked. An event page
   * cannot tell from its own path whether it is 國內活動 or 國際交流 — the
   * section is in its event.yaml, which the header never sees unless the page
   * hands it over.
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
   * SECTION_PATHS is empty since decision 31 — every page of every section lives
   * under that section's own path now. The mechanism stays, so these two checks
   * stay: any entry added later must carry its trailing slash, and a sibling
   * whose name merely starts the same way is not claimed.
   */
  it('keeps the extra-path table empty, and its rule intact', () => {
    expect(Object.keys(SECTION_PATHS)).toEqual([]);
    for (const extra of Object.values(SECTION_PATHS).flat()) {
      expect(extra.endsWith('/'), `${extra} needs a trailing slash`).toBe(true);
    }
    expect(isCurrentSection('conservative-values-archive/', 'conservative-values/')).toBe(false);
    expect(isCurrentSection('conservative-values/daily-news/', 'conservative-values/')).toBe(true);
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
      'conservative-values/daily-news/2026-08-10/',
      'conservative-values/articles/2021-01-21-us-policy-unchanged/',
      'conservative-values/left-or-right/',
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
    ['zh-tw/conservative-values/left-or-right/index.html', ['保守價值', '保守價值']],
    ['zh-tw/conservative-values/daily-news/index.html', ['保守價值', '保守價值']],
    ['zh-tw/conservative-values/daily-news/2023/index.html', ['保守價值', '保守價值']],
    ['zh-tw/conservative-values/daily-news/2026-08-10/index.html', ['保守價值', '保守價值']],
    ['zh-tw/conservative-values/articles/2021-01-21-us-policy-unchanged/index.html',
      ['保守價值', '保守價值']],
    ['ja/conservative-values/daily-news/2026-08-10/index.html', ['保守的価値', '保守的価値']],
    ['en/conservative-values/left-or-right/index.html', ['Values', 'Values']],
    // An event page now marks its section, because the route reads it out of
    // event.yaml and hands it to the header. These two are the same URL shape
    // and light up different items, which is the whole reason the path cannot
    // decide it.
    ['zh-tw/events/2026-05-02-digital-platform-anti-fraud-forum/index.html',
      ['國內活動', '國內活動']],
    ['zh-tw/events/2026-04-11-shield-of-democracy-forum/index.html',
      ['國際交流', '國際交流']],
    ['en/events/2018-12-10-founding-press-conference/index.html',
      ['Domestic', 'Domestic']],
    ['ja/about/roster/index.html', ['当会について', '当会について']],
    ['en/domestic/2023/index.html', ['Domestic', 'Domestic']],
    ['en/index.html', []],
  ];

  it.each(cases)('%s marks %j in both copies of the nav', (page, expected) => {
    expect(marked(page)).toEqual(expected);
  });
});
