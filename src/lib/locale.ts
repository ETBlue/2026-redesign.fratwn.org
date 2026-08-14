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

/** U+2009 THIN SPACE — the padding CLDR 47 puts around a multi-token range dash. */
const THIN_SPACE = ' ';

/** Separator for single-token operands: "11–13 April 2026". */
const TIGHT_RANGE_SEP = RANGE_DASH;

/** Separator for multi-token operands: "27 February – 2 March 2019". */
const SPACED_RANGE_SEP = `${THIN_SPACE}${RANGE_DASH}${THIN_SPACE}`;

/**
 * English range, with the separator pinned and everything else left to Intl.
 *
 * Intl.formatRange gets the hard parts right — month names, day/month order, and
 * eliding the repeated month or year — so those stay delegated. What it does *not*
 * give is a stable separator: the spacing around the dash comes from CLDR, and
 * CLDR changed it between Node 22.17 (ICU 77 / CLDR 47, "11–13 April 2026") and
 * Node 22.23 ("11 – 13 April 2026"). The site is built once in CI, so inheriting
 * that would mean English dates rendering however the build machine's ICU happened
 * to feel that week, and silently changing under a Node bump. We pin CLDR 47's rule:
 *
 *   - both operands a single field (only the day differs) -> tight en dash
 *   - either operand multi-field                          -> thin space either side
 *
 * The rewrite works on formatRangeToParts, not on the string, so it keys off the
 * `source` tags rather than pattern-matching for a dash. Only the literal parts
 * strictly between the last startRange field and the first endRange field are
 * replaced; a month name, a year, or an intra-operand space can never be touched,
 * because those parts are copied through verbatim. If the part sequence is ever
 * shaped in a way this cannot read, it falls back to Intl's own string rather than
 * dropping a field.
 */
function formatEnglishRange(startMs: number, endMs: number): string {
  const parts = new Intl.DateTimeFormat(INTL_LOCALE.en, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).formatRangeToParts(startMs, endMs);

  const join = (ps: typeof parts) => ps.map((p) => p.value).join('');

  let lastStart = -1;
  let firstEnd = -1;
  parts.forEach((part, i) => {
    if (part.source === 'startRange') lastStart = i;
    if (part.source === 'endRange' && firstEnd === -1) firstEnd = i;
  });

  if (lastStart === -1 || firstEnd <= lastStart) return join(parts);

  const between = parts.slice(lastStart + 1, firstEnd);
  if (between.some((p) => p.type !== 'literal')) return join(parts);

  const fields = (source: 'startRange' | 'endRange') =>
    parts.filter((p) => p.source === source && p.type !== 'literal').length;
  const separator =
    fields('startRange') === 1 && fields('endRange') === 1 ? TIGHT_RANGE_SEP : SPACED_RANGE_SEP;

  return join(parts.slice(0, lastStart + 1)) + separator + join(parts.slice(firstEnd));
}

/**
 * Render a date, or a date range for a multi-day event.
 *
 * English delegates to Intl.formatRange, which elides repeated parts correctly
 * ("11–13 April 2026", "27 February – 2 March 2019"); only the separator is
 * normalised afterwards, see formatEnglishRange.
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

  if (locale === 'en') return formatEnglishRange(utc(start).ms, utc(end).ms);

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
