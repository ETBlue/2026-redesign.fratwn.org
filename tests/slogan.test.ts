import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLOGANS, type Slogan } from '../src/lib/slogan';
import { LOCALES, type Locale } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * The slogan is three independent wordings, hand-transcribed from artwork that
 * carries no machine-readable text. Nothing can diff it against a source the
 * way tests/publications.test.ts diffs the publications list, so what these
 * pin instead is the shape — and, above all, that the three stay distinct.
 */

const allText = (s: Slogan): string[] => [
  s.headline.emphasis,
  s.headline.rest,
  ...(s.values ?? []),
  ...s.bridge,
];

describe('the slogan', () => {
  it('has an entry for every locale and no others', () => {
    expect(Object.keys(SLOGANS).sort()).toEqual([...LOCALES].sort());
  });

  it.each(LOCALES)('%s has a headline and at least one bridge line', (locale) => {
    const s = SLOGANS[locale];
    expect(s.headline.emphasis.trim()).not.toBe('');
    expect(s.headline.rest.trim()).not.toBe('');
    expect(s.bridge.length).toBeGreaterThan(0);
    for (const line of allText(s)) expect(line).toBe(line.trim());
    for (const line of allText(s)) expect(line).not.toBe('');
  });

  /**
   * The asymmetry is the point: English is not a translation of the Chinese, it
   * is the organisation's own English copy, and it says a different number of
   * things. A future edit that "completes" English with a values line, or folds
   * its two bridge lines into one, is inventing copy.
   */
  it('gives zh-tw and ja four values and one bridge line', () => {
    for (const locale of ['zh-tw', 'ja'] as const) {
      expect(SLOGANS[locale].values).toHaveLength(4);
      expect(SLOGANS[locale].bridge).toHaveLength(1);
    }
  });

  it('gives en no values line at all and two bridge lines', () => {
    expect(SLOGANS.en.values).toBeUndefined();
    expect(SLOGANS.en.bridge).toHaveLength(2);
  });

  /**
   * A copy-paste between two locales would render perfectly and be invisible to
   * anyone who does not read all three languages.
   */
  it('shares no line between any two locales', () => {
    const pairs: Array<[Locale, Locale]> = [
      ['zh-tw', 'ja'],
      ['zh-tw', 'en'],
      ['ja', 'en'],
    ];
    for (const [a, b] of pairs) {
      const inB = new Set(allText(SLOGANS[b]));
      for (const line of allText(SLOGANS[a])) expect(inB.has(line)).toBe(false);
    }
  });

  it('repeats no line within a locale', () => {
    for (const locale of LOCALES) {
      const lines = allText(SLOGANS[locale]);
      expect(new Set(lines).size).toBe(lines.length);
    }
  });

  /**
   * Japanese must not get a word space: its `rest` opens with the particle は.
   * English must get a real one, or "Right!Conservatism" is a single unbreakable
   * token on a phone.
   */
  it('separates the two halves of the headline per locale', () => {
    expect(SLOGANS.ja.headline.separator).toBe('');
    expect(SLOGANS['zh-tw'].headline.separator).toBe(' ');
    expect(SLOGANS.en.headline.separator).toBe(' ');
  });

  /**
   * The whole reason this module exists. If a later change reaches for
   * `FRAslogan.svg` again, the words go back to being outlines that no search
   * engine, screen reader or translation tool can read.
   *
   * Only *references* count — an import, an href, a src, a url() — so that
   * slogan.ts may go on explaining in prose which files it replaced.
   */
  it('is not rendered from the legacy outlined-type SVGs', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(astro|ts|css)$/.test(name)) files.push(path);
      }
    };
    walk('src');

    const reference = /(?:^\s*import\b[^\n]*|src=|href=|url\()[^\n]*FRAslogan/im;
    const offenders = files.filter((f) => reference.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

// Skipped when dist/ doesn't exist, matching tests/legacy-map.test.ts — building
// the site here would be slow and duplicate what `npm run build` does in CI.
describe.skipIf(!existsSync(distDir))('dist/ output (requires a prior `npm run build`)', () => {
  const headlineText = (locale: Locale) => {
    const { headline } = SLOGANS[locale];
    return `${headline.emphasis}${headline.separator}${headline.rest}`;
  };

  const textOfFirstH1 = (html: string) =>
    (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '').replace(/<[^>]+>/g, '');

  /**
   * The slogan moved off the home page and onto conservative-values/, where it
   * restates that page's own title instead of introducing the organisation. It
   * is one block of copy and it belongs in one place: a well-meant edit that
   * puts it back on the front page as well would have the site making its
   * headline claim twice, in two different roles.
   */
  it('renders the slogan headline on conservative-values/ and on no home page', () => {
    for (const locale of LOCALES) {
      const home = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
      const values = readFileSync(`${distDir}${locale}/conservative-values/index.html`, 'utf8');

      // Matched through the element, not as a bare substring of the page. The
      // zh-tw emphasis is 保守價值, which is also this page's nav label in
      // src/lib/site-nav.ts — and the header ships on every page, so a substring
      // test would report the slogan as present on the home page forever.
      const headline = (html: string) =>
        (html.match(/<p class="slogan-headline"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '')
          .replace(/<[^>]+>/g, '');

      expect(headline(values), `${locale} conservative-values slogan headline`)
        .toBe(headlineText(locale));

      // Nothing of the block on the home page: not the headline, and not the
      // values row or the bridge line either.
      expect(headline(home), `${locale} home page still renders the slogan headline`).toBe('');
      expect(home.includes('class="slogan'), `${locale} home page still renders the slogan`)
        .toBe(false);
      for (const line of SLOGANS[locale].bridge) {
        expect(home.includes(line), `${locale} home page still carries a bridge line`).toBe(false);
      }
    }
  });

  /**
   * The home page had NO <h1> at all before the slogan was put there: Hero
   * rendered the lead event as <h2>, which is right on a listing page where the
   * section name outranks it, but wrong here, where there is no section name.
   * With the slogan gone, Hero's `as` prop is what keeps the outline open — if
   * that call site loses `as="h1"`, the site's most important page starts at h2
   * again, and this is what says so.
   */
  it('gives every home page exactly one h1, and it is the lead event title', () => {
    for (const locale of LOCALES) {
      const html = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
      expect(html.match(/<h1[ >]/g) ?? [], `${locale} home page h1 count`).toHaveLength(1);

      // The one h1 is the hero's, and the hero's title is the lead event's — the
      // link it wraps proves it, since nothing else on the page is an h1 linking
      // into events/.
      const h1 = html.match(/<h1[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? '';
      expect(h1, `${locale} h1 is not the hero title`).toContain('class="hero-title"');
      expect(h1, `${locale} h1 does not link to the lead event`).toMatch(/href="[^"]*\/events\//);
      expect(textOfFirstH1(html).trim(), `${locale} h1 is empty`).not.toBe('');
    }
  });

  /**
   * conservative-values/ keeps its front-matter title as its h1. The slogan
   * headline is a <p> there precisely so that stays true; demoting it was the
   * point of the move, and re-promoting it for styling reasons would give the
   * page two h1s saying nearly the same thing.
   */
  it('gives conservative-values/ one h1, and it is the front-matter title', () => {
    const TITLES: Record<Locale, string> = {
      'zh-tw': '保守價值',
      ja: '保守主義',
      en: 'Conservatism',
    };
    for (const locale of LOCALES) {
      const html = readFileSync(`${distDir}${locale}/conservative-values/index.html`, 'utf8');
      expect(html.match(/<h1[ >]/g) ?? [], `${locale} conservative-values h1 count`)
        .toHaveLength(1);
      expect(textOfFirstH1(html).trim(), `${locale} conservative-values h1`).toBe(TITLES[locale]);
      expect(html, `${locale} slogan headline is not a <p>`).toContain('<p class="slogan-headline"');
      expect(headlineText(locale)).not.toBe(TITLES[locale]);
    }
  });

  // One h1 per page, everywhere — the slogan must not have introduced a second
  // one on any page that already had its own.
  it('leaves every other page type with exactly one h1', () => {
    const pages = [
      'zh-tw/domestic/index.html',
      'zh-tw/international/index.html',
      // 關於本會 is three routes, and all three carry the section's name as
      // their h1 — deliberately, the way the event listings do; what tells them
      // apart is the h2 under the tab strip. tests/about-tabs.test.ts pins that
      // shape. What matters here is only that each still has exactly one.
      'zh-tw/about/index.html',
      'zh-tw/about/roster/index.html',
      'zh-tw/about/publications/index.html',
      'zh-tw/left-or-right/index.html',
      'zh-tw/conservative-values/index.html',
      'zh-tw/daily-news/index.html',
      'zh-tw/events/2026-05-02-digital-platform-anti-fraud-forum/index.html',
    ];
    for (const page of pages) {
      const html = readFileSync(`${distDir}${page}`, 'utf8');
      expect(html.match(/<h1[ >]/g) ?? [], `${page} h1 count`).toHaveLength(1);
    }
  });
});
