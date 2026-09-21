// src/lib/legacy-map.ts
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
import { ARTICLES, articlePath } from './articles';
import { eventSegment, type DatedRef } from './slugs';

export interface LegacyTarget {
  locale: Locale;
  path: string;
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
    'DailyNews.html': { locale: 'zh-tw', path: 'daily-news/' },
    'LeftorRight.html': { locale: 'zh-tw', path: 'forum/' },
    // The only translated year archive the legacy site ever published.
    'International2020JP.html': { locale: 'ja', path: 'international/2020/' },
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

  for (let y = 2018; y <= 2025; y++) {
    map[`Domestic${y}.html`] = { locale: 'zh-tw', path: `domestic/${y}/` };
  }
  for (let y = 2019; y <= 2024; y++) {
    map[`International${y}.html`] = { locale: 'zh-tw', path: `international/${y}/` };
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

  return map;
}

// 40 entries: 6 standalone + 4 sections x 3 locales (12) + 8 Domestic years
// + 6 International years + the 8 `2020news/Z*.html` statement pages. Every
// consumer that iterates this map (the legacy-stub endpoint, the report's file
// count) should assert against this length rather than hardcoding 40 a second
// time.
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
