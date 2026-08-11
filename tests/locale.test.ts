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

  // ICU wraps the en dash in U+2009 THIN SPACE when both sides are multi-token
  // ("27 February[U+2009]–[U+2009]2 March 2019") but uses a bare dash when only the
  // day differs ("11–13 April 2026"). That is correct typography and it ships as-is;
  // the tests normalise it so a future CLDR update cannot fail the suite over
  // invisible whitespace. Verified against Node 22.17.1.
  const norm = (s: string) => s.replace(/[\u2009\u202f]/g, ' ');

  it('delegates English to Intl, which elides correctly', () => {
    expect(norm(formatEventDateRange('2026-04-11', '2026-04-13', 'en'))).toBe('11–13 April 2026');
    expect(norm(formatEventDateRange('2019-02-27', '2019-03-02', 'en'))).toBe(
      '27 February – 2 March 2019',
    );
    expect(norm(formatEventDateRange('2019-12-30', '2020-01-02', 'en'))).toBe(
      '30 December 2019 – 2 January 2020',
    );
  });

  it('does not shift the day at a year boundary west of UTC', () => {
    expect(norm(formatEventDateRange('2026-01-01', '2026-01-03', 'en'))).toBe('1–3 January 2026');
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
    const alts = alternates('events/20260502/');
    expect(alts.map((a) => a.hreflang)).toEqual(['zh-Hant-TW', 'ja', 'en', 'x-default']);
  });

  it('points x-default at the default locale', () => {
    const alts = alternates('events/20260502/');
    const xd = alts.find((a) => a.hreflang === 'x-default')!;
    expect(xd.locale).toBe('zh-tw');
  });

  it('preserves the locale-relative path', () => {
    expect(alternates('about/')[0].path).toBe('about/');
  });
});
