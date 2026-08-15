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
  // The home page shipped with NO <h1> at all until the slogan was added: Hero
  // renders the lead event as <h2>, which is right on a listing page where the
  // section name outranks it, so nothing was left to open the outline on the one
  // page that matters most. The slogan headline is now that h1. If someone later
  // demotes it back to a <p> for styling reasons, this fails.
  it('gives every home page exactly one h1, and it is the slogan headline', () => {
    for (const locale of LOCALES) {
      const html = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
      expect(html.match(/<h1[ >]/g) ?? [], `${locale} home page h1 count`).toHaveLength(1);

      const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '';
      const text = h1.replace(/<[^>]+>/g, '');
      const { headline } = SLOGANS[locale];
      expect(text, `${locale} h1 is not the slogan headline`).toBe(
        `${headline.emphasis}${headline.separator}${headline.rest}`,
      );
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
      'zh-tw/forum/index.html',
      'zh-tw/conservative-values/index.html',
      'zh-tw/daily-news/index.html',
      'zh-tw/events/20260502/index.html',
    ];
    for (const page of pages) {
      const html = readFileSync(`${distDir}${page}`, 'utf8');
      expect(html.match(/<h1[ >]/g) ?? [], `${page} h1 count`).toHaveLength(1);
    }
  });
});
