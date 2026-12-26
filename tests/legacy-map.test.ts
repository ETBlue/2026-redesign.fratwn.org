import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { EVENT_ANCHORS, LEGACY_PATHS, anchorTarget } from '../src/lib/legacy-map';
import { LOCALES } from '../src/lib/locale';
import { planRedirects, redirectsFile } from '../src/lib/cloudflare-redirects';
import { BUILT } from './built-site';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

describe('LEGACY_PATHS', () => {
  it('maps exactly the expected number of legacy paths', () => {
    // Guards against a path being added to LEGACY_PATHS without the corresponding
    // stub being emitted, or removed without noticing. 2,301 = 3 home
    // + 12 section (4 sections x 3 locales) + 8 Domestic years
    // + 16 translated Domestic years + 7 International years
    // + 7 English and 7 Japanese International years + DailyNews + LeftorRight
    // + 6 DailyNews year indexes + 8 statement pages
    // + the 2,225 十分鐘知天下 day pages.
    expect(Object.keys(LEGACY_PATHS)).toHaveLength(2301);
  });
  it('maps every legacy path to a target with a known locale', () => {
    for (const [file, target] of Object.entries(LEGACY_PATHS)) {
      expect(LOCALES, `${file} has an unknown locale`).toContain(target.locale);
    }
  });
  it('maps the Chinese section pages', () => {
    expect(LEGACY_PATHS['Domestic.html']).toEqual({ locale: 'zh-tw', path: 'domestic/' });
    expect(LEGACY_PATHS['International.html']).toEqual({ locale: 'zh-tw', path: 'international/' });
  });
  it('maps the translated section pages to their locale', () => {
    expect(LEGACY_PATHS['DomesticEN.html']).toEqual({ locale: 'en', path: 'domestic/' });
    expect(LEGACY_PATHS['DomesticJP.html']).toEqual({ locale: 'ja', path: 'domestic/' });
  });
  it('maps year archives', () => {
    expect(LEGACY_PATHS['Domestic2019.html']).toEqual({ locale: 'zh-tw', path: 'domestic/2019/' });
    // 國際交流 has no year pages: an old year page lands on the section's first page.
    expect(LEGACY_PATHS['International2024.html']).toEqual({ locale: 'zh-tw', path: 'international/' });
    expect(LEGACY_PATHS['International2025.html']).toEqual({ locale: 'zh-tw', path: 'international/' });
  });

  /**
   * The 22 translated year archives.
   *
   * The map used to hold one of them, International2020JP.html, under a comment
   * calling it the only one the old site ever published. The sweep of
   * 2026-09-21 found 21 more, live and answering 200 (decision 27). Each is a
   * real inbound URL, so each needs a redirect or it 404s on launch day.
   *
   * The two sections spell the name differently, which is why the gap went
   * unnoticed: Domestic puts the locale before the year, International after.
   */
  it('maps the 8 English and 8 Japanese Domestic year archives', () => {
    for (let y = 2018; y <= 2025; y++) {
      expect(LEGACY_PATHS[`DomesticEN${y}.html`], `DomesticEN${y}.html`)
        .toEqual({ locale: 'en', path: `domestic/${y}/` });
      expect(LEGACY_PATHS[`DomesticJP${y}.html`], `DomesticJP${y}.html`)
        .toEqual({ locale: 'ja', path: `domestic/${y}/` });
    }
    // 2026 has no year page in any language. A stub for one would be a new
    // URL, not a redirect.
    expect(LEGACY_PATHS['DomesticEN2026.html']).toBeUndefined();
    expect(LEGACY_PATHS['DomesticJP2026.html']).toBeUndefined();
  });

  it('maps the 7 English and 7 Japanese International year archives', () => {
    for (let y = 2019; y <= 2025; y++) {
      expect(LEGACY_PATHS[`International${y}EN.html`], `International${y}EN.html`)
        .toEqual({ locale: 'en', path: 'international/' });
      expect(LEGACY_PATHS[`International${y}JP.html`], `International${y}JP.html`)
        .toEqual({ locale: 'ja', path: 'international/' });
    }
    // The locale goes after the year in this section. The Domestic spelling is
    // not an alias for it.
    expect(LEGACY_PATHS['InternationalEN2021.html']).toBeUndefined();
  });
  it('maps the 8 statement pages, whose keys carry a directory segment', () => {
    // These are the only keys with a slash in them. The stub endpoint is a rest
    // route, so the slash survives and dist/2020news/Z20210121.html is emitted
    // at the spelling the old site used.
    // `2020news/` also holds 49 day pages from November and December 2020, so
    // the statements are the keys whose filename starts with Z.
    const statements = Object.keys(LEGACY_PATHS).filter((f) => f.startsWith('2020news/Z'));
    expect(statements).toHaveLength(8);
    expect(Object.keys(LEGACY_PATHS).filter((f) => f.startsWith('2020news/'))).toHaveLength(57);
    expect(LEGACY_PATHS['2020news/Z20210121.html']).toEqual({
      locale: 'zh-tw',
      path: 'conservative-values/articles/2021-01-21-us-policy-unchanged/',
    });
  });
  it('maps the standalone pages', () => {
    // Both nest under 保守價值 since decision 31.
    expect(LEGACY_PATHS['DailyNews.html'])
      .toEqual({ locale: 'zh-tw', path: 'conservative-values/daily-news/' });
    expect(LEGACY_PATHS['LeftorRight.html'])
      .toEqual({ locale: 'zh-tw', path: 'conservative-values/left-or-right/' });
  });
  it('maps the 6 十分鐘知天下 year indexes to their year pages', () => {
    expect(LEGACY_PATHS['DailyNews2023.html']).toEqual({
      locale: 'zh-tw', path: 'conservative-values/daily-news/2023/', anchors: false,
    });
    expect(Object.keys(LEGACY_PATHS).filter((f) => /^DailyNews\d{4}\.html$/.test(f)))
      .toHaveLength(6);
  });
  it('maps every home and about variant', () => {
    expect(LEGACY_PATHS['index.html']).toEqual({ locale: 'zh-tw', path: '' });
    expect(LEGACY_PATHS['indexEN.html']).toEqual({ locale: 'en', path: '' });
    expect(LEGACY_PATHS['AboutJP.html']).toEqual({ locale: 'ja', path: 'about/' });
  });
});

describe('anchorTarget', () => {
  // Decision 22: an event is served at `{date}-{slug}`, so an anchor id can no
  // longer be pasted into the URL. EVENT_ANCHORS is what translates it.
  it('maps a date anchor to its event page', () => {
    expect(anchorTarget('Domestic.html', '#20260502')).toEqual({
      locale: 'zh-tw', path: 'events/2026-05-02-digital-platform-anti-fraud-forum/',
    });
  });
  it('resolves an irregular legacy id through the alias map', () => {
    expect(anchorTarget('Domestic.html', '#2026041113')).toEqual({
      locale: 'zh-tw', path: 'events/2026-04-11-civil-defense-joint-exercise/',
    });
  });
  it('keeps the deep link whose id is exactly its start date on its own event', () => {
    // Two events start on 2026-04-11. #20260411 is the real inbound link and
    // belongs to the forum, not to the joint exercise, which #2026041113 points
    // at above.
    expect(anchorTarget('International.html', '#20260411')).toEqual({
      locale: 'zh-tw', path: 'events/2026-04-11-shield-of-democracy-forum/',
    });
  });
  it('resolves every anchor to a slugged URL, since no event is date-only now', () => {
    // 2022-01-15 was the last one held. Decision 26 settled it.
    expect(anchorTarget('Domestic.html', '#20220115')).toEqual({
      locale: 'zh-tw', path: 'events/2022-01-15-youth-national-security-confluence/',
    });
    for (const segment of Object.values(EVENT_ANCHORS)) {
      expect(segment, segment).toMatch(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/);
    }
  });
  it('falls back to the page for an 8-digit id no event has', () => {
    expect(anchorTarget('Domestic.html', '#19990101')).toEqual({
      locale: 'zh-tw', path: 'domestic/',
    });
  });
  it('maps #recent to the section listing, which already leads with the newest event', () => {
    expect(anchorTarget('Domestic.html', '#recent')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });
  it('falls back to the page mapping for an unknown anchor', () => {
    expect(anchorTarget('Domestic.html', '#nonsense')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });
  it('handles a missing hash', () => {
    expect(anchorTarget('Domestic.html', '')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });
});

// Cheap end-to-end confirmation that every LEGACY_PATHS entry actually lands
// on disk as its own literal file, not just that the map has the right shape.
// Skipped when dist/ doesn't exist (e.g. before the first `npm run build`)
// rather than building the site here, which would be slow and duplicate
// what `npm run build` already verifies in CI.
describe.skipIf(!existsSync(distDir))('dist/ output (requires a prior `npm run build`)', () => {
  // A Cloudflare build answers most old addresses with a rule in `_redirects`
  // and builds no file for them. So the check asks for one of the two, never
  // both and never neither. Any other build has no rule, so every address
  // must be a file, as before.
  const plan = BUILT.cloudflare ? planRedirects(LEGACY_PATHS, { prefix: BUILT.prefix }) : undefined;

  it('answers every LEGACY_PATHS entry: a physical .html file, or on a Cloudflare build a rule in _redirects', () => {
    for (const file of Object.keys(LEGACY_PATHS)) {
      const ruled = plan?.redirected.has(file) ?? false;
      expect(existsSync(`${distDir}${file}`), `${file} ${ruled ? 'has a rule and also a file in' : 'missing from'} dist/`).toBe(!ruled);
    }
  });

  it('holds the _redirects file with those rules on a Cloudflare build, and none on any other build', () => {
    expect(existsSync(`${distDir}_redirects`)).toBe(BUILT.cloudflare);
    if (plan) {
      expect(plan.redirected.size).toBeGreaterThan(0);
      expect(readFileSync(`${distDir}_redirects`, 'utf8')).toBe(redirectsFile(plan));
    }
  });
});
