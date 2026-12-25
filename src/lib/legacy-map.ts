// src/lib/legacy-map.ts
//
// **Every target is built, never written.** The paths come from dayPath(),
// yearPath(), articlePath() and VALUES_TAB_PATH, so when decision 31 nested the
// 保守價值 URLs, all 2,104 redirects that point into that section moved with
// them and no literal in this file had to be edited.
//
// The old site was a flat pile of hand-named .html files (Domestic.html,
// DomesticEN.html, Domestic2019.html, ...) plus in-page #YYYYMMDD anchors
// linking to individual event write-ups. Search results, other sites, and
// people's bookmarks all point at those exact filenames and fragments.
//
// This module is the single source of truth for "legacy filename -> new
// route" and "legacy filename + #anchor -> new route", consumed by the
// [...legacy].html.ts endpoint (which emits one literal redirect-stub .html
// file per entry) and by src/pages/index.astro's alias-only anchor script.
import type { Locale } from './locale';
import aliasData from './legacy-aliases.json';
import eventIndex from './event-index.json';
import dayIndex from './daily-news-index.json';
import { ARTICLES, articlePath } from './articles';
import { eventSegment, type DatedRef } from './slugs';
import { DAILY_NEWS_PATH, dayPath, yearPath } from './daily-news';
import { VALUES_TAB_PATH } from './values-tabs';

export interface LegacyTarget {
  locale: Locale;
  path: string;
  /**
   * Does this stub need the #anchor script?
   *
   * Only the pages that carried `#YYYYMMDD` deep links do — the section
   * listings and the year archives. The 2,225 day-page stubs do not, and the
   * script inlines the whole EVENT_ANCHORS table, so shipping it on every one
   * of them would add about 20 MB of identical JavaScript to `dist/`.
   *
   * Absent means yes, so the 40 hand-written entries keep the behaviour they
   * had before the day pages arrived.
   */
  anchors?: boolean;
}

// Irregular legacy anchor ids that don't equal their event's directory name —
// see legacy-aliases.json for why (multi-day events keyed by a date that isn't
// the start date, or collisions with another event already on the plain
// start-date directory).
export const ALIASES: Record<string, string> = aliasData;

/** Every event, by directory name. Written by scripts/generate-slugs.mjs. */
export const EVENTS: DatedRef[] = eventIndex;

const eventById = new Map(EVENTS.map((e) => [e.id, e]));

/**
 * Every legacy `#anchor` id -> the event's URL segment, `{date}-{slug}`.
 *
 * Decision 22 moved events off `/events/20260502/` and onto
 * `/events/2026-05-02-digital-platform-anti-fraud-forum/`, so an anchor id can
 * no longer be pasted into the URL. This table is what closes that gap, and it
 * is built once here so that anchorTarget() and the inline script in
 * src/pages/[...legacy].html.ts cannot disagree.
 *
 * Two kinds of key end up here:
 *   - the directory name itself (`20260502`, `20260411-2`), which is what the
 *     old site used for most deep links.
 *   - the irregular ids in ALIASES (`2026041113`), which point at a directory
 *     whose name is different.
 */
export const EVENT_ANCHORS: Record<string, string> = (() => {
  const anchors: Record<string, string> = {};
  for (const event of EVENTS) anchors[event.id] = eventSegment(event);
  for (const [anchorId, dir] of Object.entries(ALIASES)) {
    const event = eventById.get(dir);
    if (!event) throw new Error(`legacy-aliases.json points at a missing event: ${dir}`);
    anchors[anchorId] = eventSegment(event);
  }
  return anchors;
})();

function build(): Record<string, LegacyTarget> {
  const map: Record<string, LegacyTarget> = {
    'index.html': { locale: 'zh-tw', path: '' },
    'indexJP.html': { locale: 'ja', path: '' },
    'indexEN.html': { locale: 'en', path: '' },
    // Both nest under 保守價值 since decision 31, so both read their target from
    // the tab table rather than spelling a path that could be moved without
    // this file noticing.
    'DailyNews.html': { locale: 'zh-tw', path: DAILY_NEWS_PATH },
    'LeftorRight.html': { locale: 'zh-tw', path: VALUES_TAB_PATH.leftOrRight },
  };

  const sections: Array<[string, string]> = [
    ['Conserve', 'conservative-values/'],
    ['Domestic', 'domestic/'],
    ['International', 'international/'],
    ['About', 'about/'],
  ];
  for (const [file, path] of sections) {
    map[`${file}.html`] = { locale: 'zh-tw', path };
    map[`${file}JP.html`] = { locale: 'ja', path };
    map[`${file}EN.html`] = { locale: 'en', path };
  }

  // The year archives, Chinese and translated.
  //
  // This used to list one translated archive, International2020JP.html, with a
  // comment calling it "the only one the legacy site ever published". That was
  // wrong. The sweep of 2026-09-21 (Task 5b, decision 27) found 21 more live on
  // the old site and missing from the snapshot, plus International2025.html.
  // Without them 22 real inbound URLs would have 404ed on launch day.
  //
  // The file names are inconsistent and that is why they were missed: Domestic
  // writes the locale BEFORE the year, International writes it AFTER.
  //
  //   DomesticEN2021.html        International2021EN.html
  //   DomesticJP2021.html        International2021JP.html
  //
  // Which years exist per section and locale is not guessable either, so each
  // range is written out. A name the old site never published must not be
  // emitted: it would be a new URL, not a redirect.
  for (let y = 2018; y <= 2025; y++) {
    map[`Domestic${y}.html`] = { locale: 'zh-tw', path: `domestic/${y}/` };
  }
  // The translated Domestic archives stopped at 2021 until late 2026, when the
  // old site added 2022 to 2025 in both languages.
  for (let y = 2018; y <= 2025; y++) {
    map[`DomesticEN${y}.html`] = { locale: 'en', path: `domestic/${y}/` };
    map[`DomesticJP${y}.html`] = { locale: 'ja', path: `domestic/${y}/` };
  }
  // 國際交流 has no year pages here (it is listed by country), so the old
  // year pages land on the section's first page, which shows every event.
  for (let y = 2019; y <= 2025; y++) {
    map[`International${y}.html`] = { locale: 'zh-tw', path: 'international/' };
    map[`International${y}EN.html`] = { locale: 'en', path: 'international/' };
  }
  // Japanese: every year from 2019 to 2025 except 2020, which the old site
  // spells International2020JP.html — the same shape, and the one archive this
  // map already knew about.
  for (const y of [2019, 2020, 2021, 2022, 2023, 2024, 2025]) {
    map[`International${y}JP.html`] = { locale: 'ja', path: 'international/' };
  }

  // The old 十分鐘知天下 year indexes. Since Task 10b each year is its own page
  // here too, so each of these lands on the matching year rather than on one
  // 64,000px-tall list of every date. `DailyNews.html` stays on the archive
  // index above: it was the index of every year, and that path now serves the
  // newest year with the selector for the rest.
  //
  // 2026 has no entry because the old site never published a DailyNews2026.html.
  // A day index never carried a `#YYYYMMDD` deep link to an event, so the anchor
  // script is off, exactly as it is on the day stubs.
  for (let y = 2020; y <= 2025; y++) {
    map[`DailyNews${y}.html`] = { locale: 'zh-tw', path: yearPath(y), anchors: false };
  }

  // The 8 statement pages (decision 21). Unlike every other key here these
  // carry a directory segment, `2020news/Z20210121.html`. The stub endpoint is
  // a rest route, so a slash in the key is a slash in the emitted path and the
  // old URL is served at its exact spelling.
  //
  // They are Chinese-only pages and the old site had no translated copy, so
  // every one targets zh-tw.
  for (const article of ARTICLES) {
    map[`2020news/Z${article.id}.html`] = { locale: 'zh-tw', path: articlePath(article) };
  }

  // The 2,225 十分鐘知天下 day pages. The old site filed them under two shapes —
  // `20260810.html` at the root and `2024news/20241231.html` in a yearly
  // directory — and both are real inbound URLs, so each day is served back at
  // the exact spelling it had. Which shape a day used is in
  // daily-news-index.json, read off the old index pages.
  //
  // The index lists one date, 2025-10-29, that never had a page: the old site
  // answers it with a 140-byte stub. Its redirect goes to the archive index, so
  // the inbound link lands somewhere real instead of on a missing day.
  for (const day of DAY_PAGES) {
    map[day.legacy] = {
      locale: 'zh-tw',
      path: MISSING_DAYS.has(day.date) ? DAILY_NEWS_PATH : dayPath(day.date),
      anchors: false,
    };
  }

  return map;
}

/** Every 十分鐘知天下 day the old index lists, newest first. */
export const DAY_PAGES: ReadonlyArray<{ date: string; legacy: string }> = dayIndex.days;

/** The dates the index lists but no day page exists for. See build() below. */
export const MISSING_DAYS: ReadonlySet<string> = new Set(dayIndex.missing);

// 2,156 entries: 5 standalone + 4 sections x 3 locales (12) + 8 Domestic years
// + 8 translated Domestic years + 7 International years + 7 English and 7
// Japanese International years + 6 十分鐘知天下 year indexes + the 8
// `2020news/Z*.html` statement pages + the 2,225 day pages. Every consumer that
// iterates this map (the legacy-stub endpoint, the report's file count) should
// assert against this length rather than hardcoding the number a second time.
export const LEGACY_PATHS: Record<string, LegacyTarget> = build();

/**
 * Resolve a legacy page + its URL fragment to the new route.
 *
 * Fragments never reach the server, so this can only run client-side (see
 * the inline script in the generated stubs) — but the mapping logic itself
 * is pure and worth testing on its own, hence living here rather than being
 * inlined into the stub template.
 */
export function anchorTarget(legacyPath: string, hash: string): LegacyTarget {
  const page = LEGACY_PATHS[legacyPath];
  if (!page) {
    throw new Error(`Unmapped legacy path: ${legacyPath}`);
  }

  const id = hash.replace(/^#/, '');
  if (!id) return page;

  // An id with no event — including an 8-digit one — falls through to the page
  // mapping. Before decision 22 any 8-digit id was pasted straight into the
  // URL, which sent a visitor to a page that does not exist; now they land on
  // the section listing instead.
  const segment = EVENT_ANCHORS[id];
  if (segment) return { locale: page.locale, path: `events/${segment}/` };

  return page;
}
