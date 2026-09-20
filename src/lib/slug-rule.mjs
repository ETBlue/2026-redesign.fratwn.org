// src/lib/slug-rule.mjs
//
// The slug rule itself: how a title becomes the readable half of a URL
// (decision 22), and how two pages on the same day are kept apart.
//
// Plain JavaScript, in src/lib/, for the same reason site-config.mjs is:
// BOTH sides need it. The site reads it through src/lib/slugs.ts, and
// scripts/generate-slugs.mjs reads it directly. Node 22.17 cannot import a
// .ts file, so a rule written in TypeScript would have to be copied into the
// script, and the copy would drift. Types come from the JSDoc below, which
// tsconfig picks up because Astro's base config sets `allowJs`.
//
// Everything here is a pure function of its arguments. No file reads, no
// dates parsed into Date objects, no locale.

/**
 * How long a slug may get. "About 40 characters" in the spec; 40 exactly here,
 * because the content schema enforces the same number.
 */
export const MAX_SLUG_LENGTH = 40;

/** English articles dropped when they are the first word of a title. */
const LEADING_ARTICLES = new Set(['the', 'a', 'an']);

/**
 * Cut `text` to `max` characters on a hyphen, never inside a word.
 *
 * Slicing at `max + 1` is what makes a hyphen sitting exactly at `max` count
 * as a clean boundary. A single word longer than `max` has no hyphen to cut
 * on, so it is cut hard — a 50-character word is worse in a URL than a
 * chopped one.
 */
function cutToLength(text, max) {
  if (text.length <= max) return text;
  const window = text.slice(0, max + 1);
  const lastHyphen = window.lastIndexOf('-');
  const cut = lastHyphen > 0 ? text.slice(0, lastHyphen) : text.slice(0, max);
  return cut.replace(/-+$/, '');
}

/**
 * Turn an English title into a slug.
 *
 * Lower case, `[a-z0-9-]` only, no leading article, at most MAX_SLUG_LENGTH
 * characters, and never a leading or trailing hyphen.
 *
 * An apostrophe is deleted rather than turned into a hyphen, so "Taiwan's"
 * becomes `taiwans` and not `taiwan-s`. Both the straight and the curly form
 * are handled: the English titles in the content files carry the curly one.
 *
 * Anything outside a-z and 0-9 is dropped, which means a Chinese title slugs
 * to the empty string. That is on purpose — scripts/generate-slugs.mjs
 * translates first, and an empty slug makes a missed translation visible
 * instead of producing a percent-encoded URL.
 *
 * @param {string} text
 * @returns {string}
 */
export function slugify(text) {
  const base = text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!base) return '';

  const words = base.split('-');
  if (LEADING_ARTICLES.has(words[0])) words.shift();

  return cutToLength(words.join('-'), MAX_SLUG_LENGTH);
}

/**
 * The URL segment for a dated page: `2026-05-02-7th-anniversary`, or
 * `2026-05-02` when the slug is empty.
 *
 * `date` is a YYYY-MM-DD string and stays a string. Nothing here parses it.
 *
 * @param {string} date
 * @param {string} slug
 * @returns {string}
 */
export function buildPath(date, slug) {
  return slug ? `${date}-${slug}` : date;
}

/**
 * Add `-2`, `-3` … to slugs that would otherwise give two pages on the same
 * day the same URL.
 *
 * The number follows the directory id, ascending. That is not an arbitrary
 * tie-break: assignSlugs() in scripts/migrate-legacy.mjs already ordered
 * same-day events (legacy-id match first, then section, then title) and wrote
 * that order into the directory names — `20191027`, then `20191027-2`. Sorting
 * on the id replays it, so a re-run gives the same answer whatever order the
 * entries arrive in.
 *
 * An empty slug is numbered too: the second entry of the day gets the slug
 * `2`, so buildPath() yields `2019-10-27-2` instead of a second page on
 * `2019-10-27`.
 *
 * The input is not modified, and the output keeps the input's order.
 *
 * @template {{ id: string, date: string, slug: string }} T
 * @param {readonly T[]} entries
 * @returns {T[]}
 */
export function dedupeSlugs(entries) {
  /** @type {Map<string, T[]>} */
  const groups = new Map();
  for (const entry of entries) {
    const key = `${entry.date}\u0000${entry.slug}`;
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }

  /** @type {Map<T, string>} */
  const assigned = new Map();
  for (const group of groups.values()) {
    if (group.length === 1) {
      assigned.set(group[0], group[0].slug);
      continue;
    }
    const ordered = [...group].sort((a, b) => a.id.localeCompare(b.id));
    ordered.forEach((entry, i) => {
      assigned.set(entry, i === 0 ? entry.slug : numbered(entry.slug, i + 1));
    });
  }

  return entries.map((entry) => ({ ...entry, slug: assigned.get(entry) ?? entry.slug }));
}

/**
 * `forum` + 2 -> `forum-2`; an empty slug + 2 -> `2`. The base is shortened
 * first if the suffix would push the slug past the length limit.
 *
 * @param {string} slug
 * @param {number} n
 * @returns {string}
 */
function numbered(slug, n) {
  if (!slug) return String(n);
  const suffix = `-${n}`;
  return `${cutToLength(slug, MAX_SLUG_LENGTH - suffix.length)}${suffix}`;
}
