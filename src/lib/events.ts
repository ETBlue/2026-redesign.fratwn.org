import type { EventData } from '../content/schema';
import type { Locale } from './locale';

/**
 * What the list of press links under an event is called.
 *
 * It lives here because two places print the same list: EventCard.astro on the
 * listings and the event page itself. They used to disagree — the card had this
 * label and the page had none — so one table keeps them the same.
 */
export const COVERAGE_LABEL: Record<Locale, string> = {
  'zh-tw': '相關報導',
  ja: '関連報道',
  en: 'Coverage',
};

/** The photo count of an event entry. One table for the lead event and the rows. */
const PHOTOS: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `${n} 張照片`,
  ja: (n) => `写真 ${n} 枚`,
  en: (n) => (n === 1 ? '1 photo' : `${n} photos`),
};
export function photosLabel(locale: Locale, n: number): string {
  return PHOTOS[locale](n);
}

/** The link from an entry's summary to the event page. */
export const MORE_LABEL: Record<Locale, string> = { 'zh-tw': '閱讀全文', ja: '続きを読む', en: 'Read more' };

export interface LoadedEvent {
  slug: string;
  data: EventData;
}

export function sortNewestFirst<T extends LoadedEvent>(events: readonly T[]): T[] {
  return [...events].sort(
    (a, b) => b.data.date.localeCompare(a.data.date) || a.slug.localeCompare(b.slug),
  );
}

export function groupByYear<T extends LoadedEvent>(events: readonly T[]) {
  const buckets = new Map<number, T[]>();
  for (const e of events) {
    const year = Number(e.data.date.slice(0, 4));
    const bucket = buckets.get(year);
    if (bucket) bucket.push(e);
    else buckets.set(year, [e]);
  }
  return [...buckets.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({
      year,
      count: list.length,
      events: sortNewestFirst(list),
    }));
}

/** The width of an event page's cover, in px: the site grid. */
export const COVER_SLOT = 1104;
/** The width of the lead photograph of a list (the 7 of 12 columns), in px. */
export const LIST_LEAD_SLOT = 616;

/**
 * How a lead photograph is shown.
 *
 *   cover    it fills its place and is cut to the place's shape
 *   framed   it is shown whole on a quiet ground, and never larger than its
 *            file
 *
 * A picture is cut and enlarged only when that does no harm: the file is at
 * least as wide as the place, and it is a landscape picture (width at least
 * 1.2 × height). A narrow file would be blurred; a portrait picture would
 * lose most of itself.
 */
export function leadForm(file: { width: number; height: number }, slot: number): 'cover' | 'framed' {
  return file.width >= slot && file.width >= file.height * 1.2 ? 'cover' : 'framed';
}

/** The least number of events on the first page of a section (「最新」). */
export const RECENT_MIN = 5;

/**
 * The events on the first page of a section: the whole newest year, and when
 * that year has fewer than `min` events, the next newest events of earlier
 * years until there are `min`. Newest first.
 */
export function recentEvents<T extends LoadedEvent>(
  groups: ReadonlyArray<{ events: T[] }>,
  min: number = RECENT_MIN,
): T[] {
  const [newest, ...earlier] = groups;
  if (!newest) return [];
  const rest = earlier.flatMap((g) => g.events);
  return [...newest.events, ...rest.slice(0, Math.max(0, min - newest.events.length))];
}

/** The name of the first page of an event section in the row of years. */
export const RECENT_LABEL: Record<Locale, string> = { 'zh-tw': '最新', ja: '最新', en: 'Recent' };

/**
 * The row of years of an event section (YearRow.astro). The first link is
 * the section's first page (「最新」, which holds the newest year); each
 * earlier year is a page of its own. `current` is 'recent' or a year.
 * `path` is the page's path inside the locale.
 */
export function eventYearRow(
  groups: ReadonlyArray<{ year: number }>,
  locale: Locale,
  section: string,
  current: string,
): { path: string; label: string; current: boolean }[] {
  return groups.map((g, i) =>
    i === 0
      ? { path: `${section}/`, label: RECENT_LABEL[locale], current: current === 'recent' }
      : { path: `${section}/${g.year}/`, label: String(g.year), current: current === String(g.year) },
  );
}

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Is this paragraph of event prose only the label of a press link?
 *
 * The old site put each press link in its own `<p><a>…</a></p>` inside the
 * event's `<article>`. The first migration copied every `<p>` into the prose,
 * so the labels came out twice on the event page: once as plain text at the
 * end of the story, and again as links under 相關報導. This is the test that
 * finds those paragraphs. A paragraph counts when it equals one label, or when
 * every line of it is a label (one old block held three labels joined by line
 * breaks). Whitespace is collapsed first, because a label can wrap in the old
 * markup ("新唐人電視台報導·\n之一").
 */
export function isPressLabel(paragraph: string, sources: readonly string[]): boolean {
  const labels = new Set(sources.map(collapse));
  const text = collapse(paragraph);
  if (text === '') return false;
  if (labels.has(text)) return true;
  const lines = paragraph.split('\n').map(collapse).filter(Boolean);
  return lines.length > 1 && lines.every((l) => labels.has(l));
}

/** The paragraphs of a Markdown body that are only press-link labels. */
export function pressLabelParagraphs(body: string, sources: readonly string[]): string[] {
  return body.split(/\n\s*\n/).filter((p) => isPressLabel(p, sources));
}

/**
 * The date of a listing row, in two parts: the month and day, large, and the
 * year under it. Numbers only, so it reads the same in all three locales.
 *
 *   ('2025-04-26', '2025-04-27') → { day: '04.26–27', year: '2025' }
 *   ('2019-08-31', '2019-09-01') → { day: '08.31–09.01', year: '2019' }
 *   ('2024-12-30', '2025-01-02') → { day: '12.30–01.02', year: '2024–2025' }
 *
 * Read from the strings, never through a Date, so no time zone can move it.
 */
export function dateBlock(date: string, dateEnd?: string): { day: string; year: string } {
  const [y, m, d] = date.split('-');
  if (!dateEnd || dateEnd === date) return { day: `${m}.${d}`, year: y };
  const [y2, m2, d2] = dateEnd.split('-');
  const end = y2 !== y || m2 !== m ? `${m2}.${d2}` : d2;
  return { day: `${m}.${d}–${end}`, year: y2 !== y ? `${y}–${y2}` : y };
}

/**
 * A summary as a listing prints it. Most summaries in the content were cut at
 * a fixed length by the old site, often in the middle of a word. A summary
 * that does not end with a full stop or a closing mark gets "…", so it reads
 * as shortened rather than as a sentence that stops.
 */
export function summaryText(summary: string): string {
  const text = summary.trim();
  if (text === '' || /[。！？!?.」』）)…]$/.test(text)) return text;
  return `${text}…`;
}
