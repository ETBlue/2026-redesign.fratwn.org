import { NAME_MARK_EN } from '../src/lib/brand';
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLOGANS, type Slogan } from '../src/lib/slogan';
import { VALUES_SECTION_LABEL, VALUES_TAB_LABEL, VALUES_TAB_PATH } from '../src/lib/values-tabs';
import { TAB_LABEL, TAB_PATH } from '../src/lib/about-tabs';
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
  ...(s.name ? [s.name] : []),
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
   * All three locales carry the organisation's name, and the three strings are
   * pinned here (decision 32, amended 2026-09-27).
   *
   * Only the Chinese is transcribed: `FRAslogan.svg` sets 福和會 as type beside
   * the bridge panel. `FRAsloganJP.svg` and `FRAsloganEN.svg` put the FRA globe
   * logo mark there and spell no name at all, so the owner chose the footer's
   * wording for those two — 福和会 and FRA Taiwan — to make the three blocks
   * match. This is the one place in this section where the site says something
   * the artwork does not.
   *
   * The test stays after the change for the reason it was written: a name that
   * goes missing from one locale renders perfectly and is invisible to anyone
   * who does not read all three languages.
   */
  it('gives every locale a name, and pins which name', () => {
    expect(SLOGANS['zh-tw'].name).toBe('福和會');
    expect(SLOGANS.ja.name).toBe('福和会');
    expect(SLOGANS.en.name).toBe('FRA Taiwan');
  });

  /**
   * The Japanese and English names are the footer's, and they must not drift
   * apart from it: the owner's reason for choosing them was that the site should
   * name the organisation the same way in each language.
   *
   * Chinese is deliberately **not** the footer's string. The footer signs off
   * with the registered 社團法人福和會; the slogan uses the artwork's shorter
   * 福和會.
   */
  it('takes the ja name from the footer, the en name from the header, and the zh-tw name from the artwork', () => {
    // The footer now shows the name as a wordmark. Its ja entry still carries
    // 福和会 as the text. On en the footer's wordmark spells the full English
    // name, so the short English name is checked against the header lockup,
    // which prints it on every page.
    const footer = readFileSync('src/components/SiteFooter.astro', 'utf8');
    const table = footer.match(/const NAME_PARTS: [^=]+= \{([\s\S]*?)\n\};/)?.[1] ?? '';
    expect(table, 'the footer NAME_PARTS table moved or was renamed').not.toBe('');
    expect(table.match(/ja:\s*\{[^}]*text:\s*'([^']+)'/)?.[1], 'the ja slogan name no longer matches the footer')
      .toBe(SLOGANS.ja.name);
    const header = readFileSync('src/components/SiteHeader.astro', 'utf8');
    expect(header.match(/class="brand-sub"[^>]*>([^<]+)</)?.[1], 'the en slogan name no longer matches the header')
      .toBe(SLOGANS.en.name);
    expect(table.match(/'zh-tw':\s*\{[^}]*before:\s*'([^']+)'/)?.[1], 'zh-tw should keep the artwork wording, not the footer')
      .toBe('社團法人');
  });

  /**
   * `name` stays optional even though all three locales fill it. A locale added
   * later may have none, and Slogan.astro omits the line rather than printing an
   * empty one.
   */
  it('keeps the name optional in the type', () => {
    const source = readFileSync('src/lib/slogan.ts', 'utf8');
    expect(source, '`name` stopped being optional').toContain('name?: string;');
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

  /** The three 保守價值 pages, read from the tab table so a URL move updates both. */
  const VALUES_PAGES = Object.values(VALUES_TAB_PATH);

  /** The three 關於本會 tabs, read from the tab table so a URL move updates both. */
  const ABOUT_PAGES = Object.values(TAB_PATH);

  /** Every built page, so "on these pages and nowhere else" can be checked. */
  const everyPage = (): string[] => {
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (name === 'index.html') out.push(path);
      }
    };
    walk(distDir);
    return out;
  };

  /**
   * The slogan is on the three 關於本會 tabs and on no other page of the site
   * (owner decision 32, 2026-09-25). That is where the legacy site had it:
   * images/FRAslogan{,JP,EN}.svg opens About.html, AboutJP.html and AboutEN.html,
   * above 大事紀 — line 46 against line 400 — and no Conserve page ever showed it.
   *
   * It is one block of copy and it belongs in one place. Decision 30 put it on
   * 保守價值 and decision 31 narrowed it to that section's landing page; this
   * pins that neither of those comes back, and that the home page does not get
   * it either.
   */
  it('renders the slogan on the three 關於本會 tabs and on no other page', () => {
    const headline = (html: string) =>
      (html.match(/<p class="slogan-headline"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '')
        .replace(/<[^>]+>/g, '');

    const withSlogan = everyPage().filter((f) =>
      readFileSync(f, 'utf8').includes('class="slogan"'),
    );
    const expected = LOCALES.flatMap((locale) =>
      ABOUT_PAGES.map((path) => `${distDir}${locale}/${path}index.html`),
    );
    expect(withSlogan.sort()).toEqual(expected.sort());

    for (const locale of LOCALES) {
      for (const path of ABOUT_PAGES) {
        const html = readFileSync(`${distDir}${locale}/${path}index.html`, 'utf8');
        expect(headline(html), `${locale}/${path} slogan headline`).toBe(headlineText(locale));
      }

      // Nothing of the block in 保守價值: not the headline, and not the values
      // row or the bridge lines either.
      //
      // The home page is no longer in this list. Since 2026-12-19 the home
      // page says who 福和會 is, and its intro quotes the
      // slogan's words (src/pages/[locale]/index.astro). It does not render the
      // `.slogan` block itself; the next test checks what it does render.
      //
      // Matched through the element, not as a bare substring of the page. The
      // zh-tw emphasis is 保守價值, which is also this page's nav label in
      // src/lib/site-nav.ts — and the header ships on every page, so a substring
      // test would report the slogan as present everywhere forever.
      const others = [
        ...VALUES_PAGES.map((path) => `${distDir}${locale}/${path}index.html`),
      ];
      for (const file of others) {
        const html = readFileSync(file, 'utf8');
        expect(headline(html), `${file} renders the slogan headline`).toBe('');
        expect(html.includes('class="slogan'), `${file} renders the slogan`).toBe(false);
        for (const line of SLOGANS[locale].bridge) {
          expect(html.includes(line), `${file} carries a bridge line`).toBe(false);
        }
      }
    }
  });

  /**
   * The name line on every page that carries the slogan, in every locale — see
   * `SLOGANS` and decision 32. It is each locale's own name, never another
   * locale's: 福和會, 福和会 and FRA Taiwan are three different strings and a
   * copy-paste between them would render perfectly.
   */
  it('prints each locale its own name, above its bridge line', () => {
    const nameLine = (html: string) =>
      (html.match(/<p class="slogan-name"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '')
        .replace(/<[^>]+>/g, '');

    for (const path of ABOUT_PAGES) {
      for (const locale of LOCALES) {
        const html = readFileSync(`${distDir}${locale}/${path}index.html`, 'utf8');
        const name = SLOGANS[locale].name!;
        expect(nameLine(html), `${locale}/${path} name line`).toBe(name);

        // It is inside the bridge block and above the bridge lines, the way the
        // artwork stands it beside that panel. English has two bridge lines, so
        // the name must sit above the first of them.
        const bridge = html.match(/<div class="slogan-bridge">[\s\S]*?<\/div>/)?.[0] ?? '';
        expect(bridge, `${locale}/${path} name is outside the bridge block`)
          .toContain('class="slogan-name"');
        expect(
          bridge.indexOf('class="slogan-name"'),
          `${locale}/${path} name is below a bridge line`,
        ).toBeLessThan(bridge.indexOf(SLOGANS[locale].bridge[0]));

        // Exactly one name line, and no other locale's name anywhere on it.
        expect(html.match(/class="slogan-name"/g) ?? [], `${locale}/${path} name count`)
          .toHaveLength(1);
        for (const other of LOCALES) {
          if (other === locale) continue;
          expect(nameLine(html), `${locale}/${path} prints the ${other} name`)
            .not.toBe(SLOGANS[other].name);
        }
      }
    }
  });

  /**
   * The headline is a <p>, not a heading. Each 關於本會 tab prints its own title
   * below the strip — 大事紀, 福和會成員, 出版品 — so a heading here would open an
   * outline above the title of the page below it.
   *
   * It was an h1 for one day, on the 保守價值 landing page (the amendment to
   * decision 30). Decision 32 undid that with the move. If it becomes a heading
   * again on a page that has a title of its own, this is what says so.
   */
  it('keeps the slogan headline below heading level, and the page title above it', () => {
    for (const locale of LOCALES) {
      for (const path of ABOUT_PAGES) {
        const html = readFileSync(`${distDir}${locale}/${path}index.html`, 'utf8');
        expect(html, `${locale}/${path} slogan headline is a heading`)
          .not.toMatch(/<h[1-6][^>]*class="slogan-headline"/);
        expect(html, `${locale}/${path} slogan headline is not a <p>`)
          .toContain('<p class="slogan-headline"');

        // Order on the page: slogan, then the strip, then the page's one h1.
        const slogan = html.indexOf('<div class="slogan"');
        const strip = html.indexOf('<nav class="tab-strip"');
        const h1 = html.search(/<h1[ >]/);
        expect(slogan, `${locale}/${path} has no slogan`).toBeGreaterThan(-1);
        expect(strip, `${locale}/${path} has no tab strip`).toBeGreaterThan(-1);
        expect(slogan, `${locale}/${path} slogan is below the strip`).toBeLessThan(strip);
        expect(strip, `${locale}/${path} h1 is above the strip`).toBeLessThan(h1);

        // One h1 per page, and it is the tab's own name.
        expect(html.match(/<h1[ >]/g) ?? [], `${locale}/${path} h1 count`).toHaveLength(1);
      }

      // The three names, one per tab, in this locale.
      const headings = ABOUT_PAGES.map((path) =>
        textOfFirstH1(readFileSync(`${distDir}${locale}/${path}index.html`, 'utf8')).trim(),
      );
      expect(headings).toEqual([
        TAB_LABEL.milestones[locale],
        TAB_LABEL.roster[locale],
        TAB_LABEL.publications[locale],
      ]);
    }
  });

  /**
   * The home page opens with who 福和會 is (2026-12-19). Its one h1 is the
   * organisation's name — SLOGANS[locale].name, the same name the 關於本會
   * slogan and the footer use — and the slogan's headline and bridge lines
   * follow as text, not headings. The lead event is still there, but under the
   * 最新活動 heading, so its title is an h3 and no longer the h1.
   */
  it('gives every home page one h1, the name, with the slogan words before it', () => {
    for (const locale of LOCALES) {
      const html = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
      expect(html.match(/<h1[ >]/g) ?? [], `${locale} home page h1 count`).toHaveLength(1);
      // en: the h1 is the English wordmark, which spells the full name.
      expect(textOfFirstH1(html).trim(), `${locale} h1`).toBe(locale === 'en' ? NAME_MARK_EN.text : SLOGANS[locale].name);

      const headline = (html.match(/<p class="slogan-headline"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '')
        .replace(/<[^>]+>/g, '');
      expect(headline, `${locale} home slogan headline`).toBe(headlineText(locale));
      for (const line of SLOGANS[locale].bridge) {
        expect(html, `${locale} home bridge line`).toContain(`<p>${line}</p>`);
      }
      // Not the 關於本會 block itself: no `.slogan` wrapper and no name line.
      expect(html.includes('class="slogan"'), `${locale} home renders .slogan`).toBe(false);
      expect(html.includes('class="slogan-name"'), `${locale} home name line`).toBe(false);

      // The lead event is an h3 under 最新活動 now, still linking to its page.
      const h3 = html.match(/<h3 class="hero-title"[^>]*>[\s\S]*?<\/h3>/)?.[0] ?? '';
      expect(h3, `${locale} hero title`).toMatch(/href="[^"]*\/events\//);
    }
  });

  /**
   * Each of the three tabs has its own hero, and the page's one h1 is inside it,
   * above the tab strip (decision 31). Nothing else in a hero is a heading: the
   * four values and the six bullets are <li>, the bridge lines are <p>, and the
   * prose a hero carries starts at h2.
   *
   * All three print their own title, and the landing page's is the section's own
   * name 保守價值 (decision 32). The six bullets — English: the Goldwater
   * quotation — are on the landing page only. The slogan is on none of the
   * three; it is in 關於本會.
   */
  it('gives each 保守價值 tab one h1, inside its own hero, above the strip', () => {
    for (const locale of LOCALES) {
      for (const path of VALUES_PAGES) {
        const html = readFileSync(`${distDir}${locale}/${path}index.html`, 'utf8');
        expect(html.match(/<h1[ >]/g) ?? [], `${locale}/${path} h1 count`).toHaveLength(1);
        expect(textOfFirstH1(html).trim(), `${locale}/${path} h1 is empty`).not.toBe('');

        const hero = html.indexOf('<div class="values-hero">');
        const h1 = html.search(/<h1[ >]/);
        const strip = html.indexOf('<nav class="tab-strip"');
        expect(hero, `${locale}/${path} has no hero`).toBeGreaterThan(-1);
        expect(strip, `${locale}/${path} has no tab strip`).toBeGreaterThan(-1);
        expect(hero, `${locale}/${path} h1 is not inside the hero`).toBeLessThan(h1);
        expect(h1, `${locale}/${path} h1 is not above the strip`).toBeLessThan(strip);

        // No heading below the h1 anywhere in the hero: an h2 in the hero's
        // prose is allowed, but nothing between the h1 and the strip may be a
        // second h1.
        expect(
          html.slice(hero, strip).match(/<h1[ >]/g) ?? [],
          `${locale}/${path} hero h1 count`,
        ).toHaveLength(1);
      }

      // The landing page's h1 is the section's own name, 保守價值 — and it is
      // back there after one day as the slogan headline (decision 32).
      const values = readFileSync(`${distDir}${locale}/conservative-values/index.html`, 'utf8');
      expect(values, `${locale} landing page has no page title`)
        .toContain('<h1 class="page-title"');
      expect(textOfFirstH1(values).trim(), `${locale} conservative-values h1`)
        .toBe(VALUES_SECTION_LABEL[locale]);
      expect(values, `${locale} landing page still has the old hero name label`)
        .not.toContain('values-hero-name');

      // The other two print their own title, which is neither the section's name
      // nor the slogan.
      for (const path of VALUES_PAGES) {
        if (path === 'conservative-values/') continue;
        const html = readFileSync(`${distDir}${locale}/${path}index.html`, 'utf8');
        expect(html, `${locale}/${path} has no page title`).toContain('<h1 class="page-title"');
        expect(textOfFirstH1(html).trim(), `${locale}/${path} h1 is the slogan`)
          .not.toBe(headlineText(locale));
        expect(textOfFirstH1(html).trim(), `${locale}/${path} h1 is the section's name`)
          .not.toBe(VALUES_SECTION_LABEL[locale]);
        expect(html, `${locale}/${path} still has the old hero name label`)
          .not.toContain('values-hero-name');
      }
    }
  });

  /**
   * The page's title in the browser tab is the name of the list it holds, not
   * its h1 and not the front matter. Owner decision, 2026-09-24, unchanged: the
   * h1 is 保守價值 because the page opens the section, and the browser tab says
   * 保守觀點 because that is what is on the page.
   */
  it('titles conservative-values/ with the name of the list it holds', () => {
    for (const locale of LOCALES) {
      const html = readFileSync(`${distDir}${locale}/conservative-values/index.html`, 'utf8');
      const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '';
      expect(title, `${locale} <title>`).toBe(`${VALUES_TAB_LABEL.values[locale]} — 福和會`);
      expect(textOfFirstH1(html).trim(), `${locale} h1 and <title> are the same word`)
        .not.toBe(VALUES_TAB_LABEL.values[locale]);
    }
  });

  // One h1 per page, everywhere — the slogan must not have introduced a second
  // one on any page that already had its own.
  it('leaves every other page type with exactly one h1', () => {
    const pages = [
      'zh-tw/domestic/index.html',
      'zh-tw/international/index.html',
      // 關於本會 is three routes, each with its own name as its h1 below the
      // strip, and the slogan above the strip on all three (decisions 29 and
      // 32). tests/about-tabs.test.ts pins that shape. What matters here is
      // only that each still has exactly one h1.
      'zh-tw/about/index.html',
      'zh-tw/about/roster/index.html',
      'zh-tw/about/publications/index.html',
      'zh-tw/conservative-values/left-or-right/index.html',
      'zh-tw/conservative-values/index.html',
      'zh-tw/conservative-values/daily-news/index.html',
      'zh-tw/events/2026-05-02-digital-platform-anti-fraud-forum/index.html',
    ];
    for (const page of pages) {
      const html = readFileSync(`${distDir}${page}`, 'utf8');
      expect(html.match(/<h1[ >]/g) ?? [], `${page} h1 count`).toHaveLength(1);
    }
  });
});
