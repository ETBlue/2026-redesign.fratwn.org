// tests/locale.test.ts
import { describe, it, expect } from 'vitest';
import { formatEventDate, formatEventDateRange, htmlLang, localeLabel, alternates } from '../src/lib/locale';

describe('formatEventDate', () => {
  it('formats Traditional Chinese', () => {
    expect(formatEventDate('2026-05-02', 'zh-tw')).toBe('2026年5月2日');
  });

  it('formats Japanese', () => {
    expect(formatEventDate('2026-05-02', 'ja')).toBe('2026年5月2日');
  });

  it('formats English', () => {
    expect(formatEventDate('2026-05-02', 'en')).toBe('2 May 2026');
  });

  // The regression guard. Run under `npm run test:tz` (TZ=America/New_York)
  // this must still say the 2nd, not the 1st.
  //
  // This only guards the western half of the Date.UTC + timeZone:'UTC' pair:
  // dropping Date.UTC (constructing local midnight, then formatting it as UTC)
  // shifts the day *earlier* only in zones east of UTC, so a west-of-UTC run
  // alone can't catch it. `npm run test:tz` therefore runs the whole suite
  // twice — once under TZ=America/New_York (west) and once under
  // TZ=Asia/Tokyo (east) — so together the two runs cover both directions.
  // Don't remove either pass as "redundant."
  it('does not shift the day in a timezone west of UTC', () => {
    expect(formatEventDate('2026-05-02', 'en')).toBe('2 May 2026');
    expect(formatEventDate('2026-01-01', 'en')).toBe('1 January 2026');
  });
});

describe('formatEventDateRange', () => {
  it('renders a single date when there is no end', () => {
    expect(formatEventDateRange('2026-05-02', undefined, 'zh-tw')).toBe('2026年5月2日');
    expect(formatEventDateRange('2026-05-02', undefined, 'en')).toBe('2 May 2026');
  });

  it('elides the repeated year and month in Chinese', () => {
    expect(formatEventDateRange('2026-04-11', '2026-04-13', 'zh-tw')).toBe('2026年4月11日–13日');
  });

  it('elides only the year when the months differ, in Chinese', () => {
    expect(formatEventDateRange('2019-02-27', '2019-03-02', 'zh-tw')).toBe('2019年2月27日–3月2日');
  });

  it('writes both years in full when the range crosses a year, in Chinese', () => {
    expect(formatEventDateRange('2019-12-30', '2020-01-02', 'zh-tw')).toBe(
      '2019年12月30日–2020年1月2日',
    );
  });

  it('uses the same en dash for Japanese, not ICU default ～', () => {
    expect(formatEventDateRange('2026-04-11', '2026-04-13', 'ja')).toBe('2026年4月11日–13日');
  });

  it('uses U+2013 EN DASH, not a hyphen or an em dash', () => {
    const out = formatEventDateRange('2026-04-11', '2026-04-13', 'zh-tw');
    expect(out).toContain('–');
    expect(out).not.toContain('-');
    expect(out).not.toContain('—');
  });

  // The English separator is pinned by formatEventDateRange, NOT inherited from ICU,
  // so these expectations are exact and must stay exact.
  //
  // An earlier version of this file normalised U+2009/U+202F to a plain space and
  // claimed that made it immune to CLDR updates. It did not: it only smoothed
  // thin-space-vs-regular-space, never space-vs-no-space. CLDR 47 (Node 22.17)
  // renders a same-month range "11-13 April 2026" tight; the CLDR shipped with Node
  // 22.23 renders it "11 - 13 April 2026". That killed a CI deploy, and worse, it
  // meant the built site's date spacing depended on the build machine's ICU.
  //
  // These assertions must fail if the spacing rule changes, and must not vary with
  // the host's ICU version. Spell every separator out.
  const TIGHT = '\u2013'; // en dash, no padding
  const SPACED = '\u2009\u2013\u2009'; // thin space, en dash, thin space

  it('lets Intl elide the repeated month and year, with the separator pinned', () => {
    expect(formatEventDateRange('2026-04-11', '2026-04-13', 'en')).toBe(`11${TIGHT}13 April 2026`);
    expect(formatEventDateRange('2019-02-27', '2019-03-02', 'en')).toBe(
      `27 February${SPACED}2 March 2019`,
    );
    expect(formatEventDateRange('2019-12-30', '2020-01-02', 'en')).toBe(
      `30 December 2019${SPACED}2 January 2020`,
    );
  });

  it('pins the exact separator bytes for both English range shapes', () => {
    const tight = formatEventDateRange('2026-04-11', '2026-04-13', 'en');
    const spaced = formatEventDateRange('2019-02-27', '2019-03-02', 'en');

    for (const out of [tight, spaced]) {
      // Exactly one dash-like character, and it is U+2013 -- never a hyphen, a
      // figure/em dash, or a minus sign, whichever of those ICU happens to emit.
      expect(out.match(/[-\u2010-\u2015\u2212]/g)).toEqual(['\u2013']);
      expect(out).not.toContain('\u202f'); // NARROW NO-BREAK SPACE, ICU's other thin space
      expect(out).not.toContain('\u00a0'); // NO-BREAK SPACE
    }

    // Same-month range: digits hard against the dash, no whitespace of any kind.
    expect(tight[tight.indexOf(TIGHT) - 1]).toBe('1');
    expect(tight[tight.indexOf(TIGHT) + 1]).toBe('1');
    expect(tight).not.toContain('\u2009');

    // Multi-token range: exactly two thin spaces, one either side of the dash.
    expect(spaced.match(/\u2009/g)).toEqual(['\u2009', '\u2009']);
    expect(spaced[spaced.indexOf(TIGHT) - 1]).toBe('\u2009');
    expect(spaced[spaced.indexOf(TIGHT) + 1]).toBe('\u2009');
  });

  it('does not shift the day at a year boundary west of UTC', () => {
    expect(formatEventDateRange('2026-01-01', '2026-01-03', 'en')).toBe(`1${TIGHT}3 January 2026`);
  });

  // formatEventDate is a plain format() with no range separator for CLDR to respace,
  // but the single date sits beside the ranges in the same listing -- so pin its
  // whitespace rather than assume it.
  it('separates the English single date with plain spaces only', () => {
    const out = formatEventDate('2026-05-02', 'en');
    expect(out).toBe('2 May 2026');
    expect(out.match(/\s/g)).toEqual([' ', ' ']);
  });
});

describe('htmlLang', () => {
  it('maps zh-tw to the script subtag Chrome and Safari expect', () => {
    expect(htmlLang('zh-tw')).toBe('zh-Hant');
  });
  it('passes through ja and en', () => {
    expect(htmlLang('ja')).toBe('ja');
    expect(htmlLang('en')).toBe('en');
  });
});

describe('localeLabel', () => {
  it('labels each locale in its own language', () => {
    expect(localeLabel('zh-tw')).toBe('繁中');
    expect(localeLabel('ja')).toBe('日本語');
    expect(localeLabel('en')).toBe('EN');
  });
});

describe('alternates', () => {
  it('returns one entry per locale plus x-default', () => {
    const alts = alternates('events/2026-05-02-digital-platform-anti-fraud-forum/');
    expect(alts.map((a) => a.hreflang)).toEqual(['zh-Hant-TW', 'ja', 'en', 'x-default']);
  });

  it('points x-default at the default locale', () => {
    const alts = alternates('events/2026-05-02-digital-platform-anti-fraud-forum/');
    const xd = alts.find((a) => a.hreflang === 'x-default')!;
    expect(xd.locale).toBe('zh-tw');
  });

  it('preserves the locale-relative path', () => {
    expect(alternates('about/')[0].path).toBe('about/');
  });
});
