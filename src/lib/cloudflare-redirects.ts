// src/lib/cloudflare-redirects.ts
//
// The `_redirects` and `_headers` files of a Cloudflare build.
//
// GitHub Pages cannot answer with a 301, so there every old address is an HTML
// stub (src/pages/[...legacy].html.ts). Cloudflare can, and it reads the rules
// from a `_redirects` file at the root of the upload. This module turns
// LEGACY_PATHS into that file.
//
// Three facts from Cloudflare's docs shape it
// (https://developers.cloudflare.com/pages/configuration/redirects/):
//
//   1. A file holds at most 2,000 static rules and 100 dynamic rules. A rule is
//      dynamic when its source has a `*` or a `:placeholder`.
//   2. Static rules must come before dynamic rules. Cloudflare counts every
//      rule after the first dynamic one as dynamic.
//   3. A redirect is followed even when a file exists at the same path.
//
// LEGACY_PATHS has more than 2,000 entries, and most are 十分鐘知天下 day pages:
// `20241231.html` or `2024news/20241231.html` goes to `.../2024-12-31/`. One
// dynamic rule covers one month of one spelling:
//
//   /2024news/202412:day.html  /zh-tw/.../2024-12-:day/  301
//
// A placeholder matches every character up to the next slash, so `:day` takes
// the two digits before `.html`.
//
// An old address that carried `#YYYYMMDD` links is never redirected here. A
// server never sees the part after `#`, so only the script in the HTML stub can
// send that visitor to the right event. Those addresses stay stubs.
import type { LegacyTarget } from './legacy-map';

export const MAX_STATIC_RULES = 2000;
export const MAX_DYNAMIC_RULES = 100;
/** Cloudflare's limit for one rule, in characters. */
export const MAX_RULE_LENGTH = 1000;

export interface RedirectPlan {
  /** Exact-path rules, `[source, target]`. Written first. */
  staticRules: Array<[string, string]>;
  /** Pattern rules, `[source, target]`. Written after every static rule. */
  dynamicRules: Array<[string, string]>;
  /** The keys of LEGACY_PATHS that a rule covers. These need no stub. */
  redirected: Set<string>;
  /** The keys that carried `#` links. These stay HTML stubs on purpose. */
  anchorStubs: string[];
  /** The keys left over because the limits were reached. These stay stubs too. */
  overflowStubs: string[];
}

export interface RedirectOptions {
  /** The base path as a prefix: `''` for the root, else `/sub`. */
  prefix?: string;
  maxStatic?: number;
  maxDynamic?: number;
}

/** `2024news/20241231.html` -> its folder, month and day. */
const DAY_FILE = /^((?:[^/]+\/)*)(\d{4})(\d{2})(\d{2})\.html$/;

interface DayGroup {
  source: string;
  target: string;
  keys: string[];
}

/**
 * Decide which old addresses become `_redirects` rules and which stay stubs.
 *
 * `index.html` is left out of every list: it is the root page itself, not a
 * stub (see getStaticPaths in src/pages/[...legacy].html.ts).
 */
export function planRedirects(
  paths: Record<string, LegacyTarget>,
  { prefix = '', maxStatic = MAX_STATIC_RULES, maxDynamic = MAX_DYNAMIC_RULES }: RedirectOptions = {},
): RedirectPlan {
  const from = (file: string) => `${prefix}/${file}`;
  const to = (target: LegacyTarget) => `${prefix}/${target.locale}/${target.path}`;

  const anchorStubs: string[] = [];
  const singles: string[] = [];
  const groups = new Map<string, DayGroup>();

  for (const [file, target] of Object.entries(paths)) {
    if (file === 'index.html') continue;
    if (target.anchors !== false) {
      anchorStubs.push(file);
      continue;
    }
    // A day page whose target ends in the same date fits a month rule.
    const day = DAY_FILE.exec(file);
    const tail = day ? `${day[2]}-${day[3]}-${day[4]}/` : undefined;
    if (day && tail && target.path.endsWith(tail)) {
      const [, dir, y, m] = day;
      const head = target.path.slice(0, -tail.length);
      const key = `${dir}|${y}${m}|${target.locale}|${head}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          source: from(`${dir}${y}${m}:day.html`),
          target: `${prefix}/${target.locale}/${head}${y}-${m}-:day/`,
          keys: [],
        };
        groups.set(key, group);
      }
      group.keys.push(file);
    } else {
      singles.push(file);
    }
  }

  // The biggest months get the pattern rules. A month with one day gains
  // nothing from a pattern, so it is written as a static rule.
  const ranked = [...groups.values()].sort((a, b) => b.keys.length - a.keys.length);
  const dynamic = ranked.filter((g) => g.keys.length > 1).slice(0, maxDynamic);
  const taken = new Set(dynamic);
  for (const group of ranked) if (!taken.has(group)) singles.push(...group.keys);

  const staticKeys = singles.slice(0, maxStatic);
  const overflowStubs = singles.slice(maxStatic);

  const staticRules = staticKeys.map((file): [string, string] => [from(file), to(paths[file])]);
  const dynamicRules = dynamic.map((g): [string, string] => [g.source, g.target]);

  for (const [source, target] of [...staticRules, ...dynamicRules]) {
    const length = `${source} ${target} 301`.length;
    if (length > MAX_RULE_LENGTH) throw new Error(`Redirect rule is ${length} characters, over ${MAX_RULE_LENGTH}: ${source}`);
    if (/\s/.test(source) || /\s/.test(target)) throw new Error(`Redirect rule has a space in a path: ${source}`);
  }

  return {
    staticRules,
    dynamicRules,
    redirected: new Set([...staticKeys, ...dynamic.flatMap((g) => g.keys)]),
    anchorStubs,
    overflowStubs,
  };
}

/** The text of the `_redirects` file. Static rules first, as Cloudflare needs. */
export function redirectsFile(plan: RedirectPlan): string {
  const line = ([source, target]: [string, string]) => `${source} ${target} 301`;
  return [
    '# Addresses of the old site. Written by src/lib/cloudflare-redirects.ts.',
    `# ${plan.staticRules.length} static rules, then ${plan.dynamicRules.length} pattern rules.`,
    ...plan.staticRules.map(line),
    ...plan.dynamicRules.map(line),
    '',
  ].join('\n');
}

/**
 * The text of the `_headers` file, or `undefined` when no header is needed.
 *
 * One rule only: with `noIndex`, every path is sent with `X-Robots-Tag`. That
 * also covers the files a robots meta tag cannot reach, such as PDFs and images.
 */
export function headersFile({ prefix = '', noIndex = false }: { prefix?: string; noIndex?: boolean } = {}): string | undefined {
  if (!noIndex) return undefined;
  return `${prefix}/*\n  X-Robots-Tag: noindex, nofollow\n`;
}
