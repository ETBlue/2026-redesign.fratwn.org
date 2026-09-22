import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { EVENT_ANCHORS, LEGACY_PATHS, anchorTarget } from '../src/lib/legacy-map';
import { LOCALES } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

describe('LEGACY_PATHS', () => {
  it('maps exactly the expected number of legacy paths', () => {
    // Guards against a path being added to LEGACY_PATHS without the corresponding
    // stub being emitted, or removed without noticing. 2,134 = 3 home
    // + 12 section (4 sections x 3 locales) + 8 Domestic years
    // + 6 International years + International2020JP + DailyNews + LeftorRight
    // + 6 DailyNews year indexes + 8 statement pages
    // + the 2,088 十分鐘知天下 day pages.
    expect(Object.keys(LEGACY_PATHS)).toHaveLength(2134);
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
    expect(LEGACY_PATHS['International2024.html']).toEqual({ locale: 'zh-tw', path: 'international/2024/' });
  });
  it('maps the one translated archive', () => {
    expect(LEGACY_PATHS['International2020JP.html']).toEqual({ locale: 'ja', path: 'international/2020/' });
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
      path: 'articles/2021-01-21-us-policy-unchanged/',
    });
  });
  it('maps the standalone pages', () => {
    expect(LEGACY_PATHS['DailyNews.html']).toEqual({ locale: 'zh-tw', path: 'daily-news/' });
    expect(LEGACY_PATHS['LeftorRight.html']).toEqual({ locale: 'zh-tw', path: 'left-or-right/' });
  });
  it('maps the 6 十分鐘知天下 year indexes to their year pages', () => {
    expect(LEGACY_PATHS['DailyNews2023.html']).toEqual({
      locale: 'zh-tw', path: 'daily-news/2023/', anchors: false,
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
  it('emits one physical .html file per LEGACY_PATHS entry', () => {
    for (const file of Object.keys(LEGACY_PATHS)) {
      expect(existsSync(`${distDir}${file}`), `${file} missing from dist/`).toBe(true);
    }
  });
});
