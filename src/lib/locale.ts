export const LOCALES = ['zh-tw', 'ja', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'zh-tw';

const INTL_LOCALE: Record<Locale, string> = {
  'zh-tw': 'zh-TW',
  ja: 'ja-JP',
  en: 'en-GB',
};

const HTML_LANG: Record<Locale, string> = {
  'zh-tw': 'zh-Hant',
  ja: 'ja',
  en: 'en',
};

const HREFLANG: Record<Locale, string> = {
  'zh-tw': 'zh-Hant-TW',
  ja: 'ja',
  en: 'en',
};

const LABEL: Record<Locale, string> = {
  'zh-tw': '繁中',
  ja: '日本語',
  en: 'EN',
};

/**
 * Format a YYYY-MM-DD string for display.
 *
 * The date is reconstructed with Date.UTC and formatted with timeZone:'UTC'.
 * Both halves are required: `new Date('2026-05-02')` is midnight UTC, and
 * formatting that in any timezone west of UTC yields the previous day.
 */
export function formatEventDate(iso: string, locale: Locale): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(y, m - 1, d));
}

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, ms: Date.UTC(y, m - 1, d) };
};

/**
 * U+2013 EN DASH, in all three locales.
 *
 * ICU's own defaults would be 至 for Chinese and ～ for Japanese, but an en dash
 * is what English already gets from Intl, so this keeps one range mark across the
 * whole site. No spaces around it: CJK typography does not space punctuation, and
 * the glyph is wide enough to read without help.
 */
const RANGE_DASH = '–';

/**
 * Render a date, or a date range for a multi-day event.
 *
 * English delegates to Intl.formatRange, which elides repeated parts correctly
 * ("11–13 April 2026", "27 February – 2 March 2019").
 *
 * Chinese and Japanese are assembled by hand because ICU drops the 年月日 form for
 * ranges and emits "2026/4/11至2026/4/13" — jarring beside the single-date form
 * "2026年5月2日" on the same listing. CJK date order is perfectly regular, so
 * hand-assembly is safe here in a way it would not be for English month names.
 */
export function formatEventDateRange(
  start: string,
  end: string | undefined,
  locale: Locale,
): string {
  if (!end || end === start) return formatEventDate(start, locale);

  if (locale === 'en') {
    return new Intl.DateTimeFormat(INTL_LOCALE.en, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).formatRange(utc(start).ms, utc(end).ms);
  }

  const a = utc(start);
  const b = utc(end);
  const head = `${a.y}年${a.m}月${a.d}日`;

  if (a.y === b.y && a.m === b.m) return `${head}${RANGE_DASH}${b.d}日`;
  if (a.y === b.y) return `${head}${RANGE_DASH}${b.m}月${b.d}日`;
  return `${head}${RANGE_DASH}${b.y}年${b.m}月${b.d}日`;
}

export function htmlLang(locale: Locale): string {
  return HTML_LANG[locale];
}

export function localeLabel(locale: Locale): string {
  return LABEL[locale];
}

export function alternates(path: string) {
  const perLocale = LOCALES.map((locale) => ({
    locale,
    hreflang: HREFLANG[locale],
    path,
  }));
  return [...perLocale, { locale: DEFAULT_LOCALE, hreflang: 'x-default', path }];
}
