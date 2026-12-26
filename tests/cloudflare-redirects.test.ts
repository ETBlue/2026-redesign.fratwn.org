import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { LEGACY_PATHS, type LegacyTarget } from '../src/lib/legacy-map';
import {
  MAX_DYNAMIC_RULES, MAX_STATIC_RULES, headersFile, planRedirects, redirectsFile,
} from '../src/lib/cloudflare-redirects';
import { BUILT } from './built-site';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * Answer a request the way Cloudflare does: an exact static rule first, then
 * the pattern rules from the top. A placeholder matches every character except
 * a slash. Returns the target, or `undefined` when no rule matches.
 */
function follow(rules: string, path: string): string | undefined {
  const lines = rules.split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(' '));
  const exact = lines.find(([source]) => !source.includes(':') && source === path);
  if (exact) return exact[1];
  for (const [source, target] of lines.filter(([s]) => s.includes(':'))) {
    const pattern = source
      .replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')
      .replace(/:([A-Za-z]\w*)/g, '(?<$1>[^/]+)');
    const match = new RegExp(`^${pattern}$`).exec(path);
    if (!match) continue;
    let out = target;
    for (const [name, value] of Object.entries(match.groups ?? {})) out = out.replaceAll(`:${name}`, value);
    return out;
  }
  return undefined;
}

describe('planRedirects on the real map', () => {
  const plan = planRedirects(LEGACY_PATHS);
  const file = redirectsFile(plan);

  it('stays inside the limits of a _redirects file', () => {
    expect(plan.staticRules.length).toBeLessThanOrEqual(MAX_STATIC_RULES);
    expect(plan.dynamicRules.length).toBeLessThanOrEqual(MAX_DYNAMIC_RULES);
  });

  it('accounts for every old address: a rule, a stub, or the root page', () => {
    const all = Object.keys(LEGACY_PATHS).filter((f) => f !== 'index.html');
    const seen = [...plan.redirected, ...plan.anchorStubs, ...plan.overflowStubs];
    expect(seen).toHaveLength(all.length);
    expect(new Set(seen)).toEqual(new Set(all));
  });

  it('covers 2,231 addresses with 7 static and 74 pattern rules, and keeps 69 stubs', () => {
    expect(plan.redirected.size).toBe(2231);
    expect(plan.staticRules).toHaveLength(7);
    expect(plan.dynamicRules).toHaveLength(74);
    expect(plan.anchorStubs).toHaveLength(69);
    expect(plan.overflowStubs).toHaveLength(0);
  });

  it('never redirects an address that carried # links', () => {
    for (const [name, target] of Object.entries(LEGACY_PATHS)) {
      if (target.anchors === false) continue;
      expect(plan.redirected.has(name), name).toBe(false);
      expect(follow(file, `/${name}`), name).toBeUndefined();
    }
  });

  it('sends every redirected address to the target the map names', () => {
    for (const name of plan.redirected) {
      const target = LEGACY_PATHS[name];
      expect(follow(file, `/${name}`), name).toBe(`/${target.locale}/${target.path}`);
    }
  });

  it('sends both spellings of a day page to the day', () => {
    expect(follow(file, '/20261225.html')).toBe('/zh-tw/conservative-values/daily-news/2026-12-25/');
    expect(follow(file, '/2024news/20241231.html')).toBe('/zh-tw/conservative-values/daily-news/2024-12-31/');
  });

  it('sends the day with no page to the archive, not to a missing day', () => {
    expect(follow(file, '/20251029.html')).toBe('/zh-tw/conservative-values/daily-news/');
  });

  it('writes every static rule before the first pattern rule', () => {
    const sources = file.split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(' ')[0]);
    const firstPattern = sources.findIndex((s) => s.includes(':'));
    expect(firstPattern).toBe(plan.staticRules.length);
    expect(sources.slice(firstPattern).every((s) => s.includes(':'))).toBe(true);
  });

  it('writes one rule per line: source, target, 301', () => {
    for (const line of file.split('\n').filter((l) => l && !l.startsWith('#'))) {
      expect(line).toMatch(/^\/\S+ \/\S+\/ 301$/);
      expect(line.length).toBeLessThanOrEqual(1000);
    }
  });

  it('puts the base path on both sides of a rule', () => {
    const sub = redirectsFile(planRedirects(LEGACY_PATHS, { prefix: '/sub' }));
    expect(follow(sub, '/sub/20261225.html')).toBe('/sub/zh-tw/conservative-values/daily-news/2026-12-25/');
    expect(follow(sub, '/sub/DailyNews2023.html')).toBe('/sub/zh-tw/conservative-values/daily-news/2023/');
    expect(follow(sub, '/20261225.html')).toBeUndefined();
  });
});

describe('planRedirects under tight limits', () => {
  const day = (d: string): LegacyTarget => ({ locale: 'zh-tw', path: `news/2024-${d.slice(4, 6)}-${d.slice(6)}/`, anchors: false });
  const paths: Record<string, LegacyTarget> = {
    'index.html': { locale: 'zh-tw', path: '' },
    'Section.html': { locale: 'zh-tw', path: 'section/' },
    'Year.html': { locale: 'zh-tw', path: 'news/2024/', anchors: false },
    '20240101.html': day('20240101'),
    '20240102.html': day('20240102'),
    '20240103.html': day('20240103'),
    '20240201.html': day('20240201'),
    '20240202.html': day('20240202'),
    '20240301.html': day('20240301'),
    // The date is right but the target is not the day: no pattern may take it.
    '20240104.html': { locale: 'zh-tw', path: 'news/', anchors: false },
  };

  it('gives the pattern rules to the biggest months', () => {
    const plan = planRedirects(paths, { maxDynamic: 1 });
    expect(plan.dynamicRules).toEqual([['/202401:day.html', '/zh-tw/news/2024-01-:day/']]);
    expect(plan.staticRules.map(([s]) => s).sort()).toEqual(
      ['/20240104.html', '/20240201.html', '/20240202.html', '/20240301.html', '/Year.html']);
    expect(plan.anchorStubs).toEqual(['Section.html']);
    expect(plan.overflowStubs).toEqual([]);
  });

  it('writes a month with one day as a static rule', () => {
    const plan = planRedirects(paths);
    expect(plan.dynamicRules.map(([s]) => s)).toEqual(['/202401:day.html', '/202402:day.html']);
    expect(plan.staticRules.map(([s]) => s)).toContain('/20240301.html');
  });

  it('keeps a stub for each address the limits leave out', () => {
    const plan = planRedirects(paths, { maxDynamic: 1, maxStatic: 2 });
    expect(plan.staticRules).toHaveLength(2);
    expect(plan.overflowStubs).toHaveLength(3);
    for (const name of plan.overflowStubs) expect(plan.redirected.has(name)).toBe(false);
    // 1 root page + 1 anchor stub + 3 by pattern + 2 static + 3 left over.
    expect(1 + plan.anchorStubs.length + plan.redirected.size + plan.overflowStubs.length)
      .toBe(Object.keys(paths).length);
  });
});

describe('headersFile', () => {
  it('writes nothing unless search engines must stay out', () => {
    expect(headersFile()).toBeUndefined();
    expect(headersFile({ noIndex: false })).toBeUndefined();
  });
  it('sends X-Robots-Tag for every path', () => {
    expect(headersFile({ noIndex: true })).toBe('/*\n  X-Robots-Tag: noindex, nofollow\n');
    expect(headersFile({ noIndex: true, prefix: '/sub' })).toBe('/sub/*\n  X-Robots-Tag: noindex, nofollow\n');
  });
});

// Only a Cloudflare build carries the Cloudflare files. The default build is
// for GitHub Pages and must not have them.
describe.skipIf(!existsSync(distDir))('the build in dist/', () => {
  it('has _redirects only when it is for Cloudflare, and _headers only when that build also keeps search engines out', () => {
    expect(existsSync(`${distDir}_redirects`), '_redirects').toBe(BUILT.cloudflare);
    expect(existsSync(`${distDir}_headers`), '_headers').toBe(BUILT.cloudflare && BUILT.noIndex);
  });
});
