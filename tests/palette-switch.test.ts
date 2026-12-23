// The six colour schemes and the temporary preview switch (src/lib/palette.ts).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PALETTES, DEFAULT_PALETTE, resolvePalette, paletteAttr, PALETTE_PREVIEW_SCRIPT } from '../src/lib/palette';

describe('the build-time scheme', () => {
  it('knows three schemes, teal first', () => {
    expect(PALETTES).toEqual(['teal', 'warm', 'classic']);
    expect(DEFAULT_PALETTE).toBe('teal');
  });
  it('accepts each known scheme', () => {
    for (const p of PALETTES) expect(resolvePalette(p)).toBe(p);
  });
  it('falls back to teal for nothing, an unknown value or a removed scheme', () => {
    for (const v of [undefined, '', 'navy', 'TEAL', 'green', 'blue', 'warm-green']) expect(resolvePalette(v)).toBe('teal');
  });
  it('sets no attribute for teal, so teal is the default when nothing is set', () => {
    expect(paletteAttr('teal')).toBeUndefined();
    expect(paletteAttr('warm')).toBe('warm');
    expect(paletteAttr('classic')).toBe('classic');
  });
});

/** Runs the inline script against a fake page and returns what it did. */
function run(search: string, stored: Record<string, string> = {}, opts: { noStorage?: boolean } = {}) {
  const attrs: Record<string, string> = {};
  const store = { ...stored };
  const win = {
    location: { search },
    get sessionStorage() {
      if (opts.noStorage) throw new Error('blocked');
      return {
        getItem: (k: string) => (k in store ? store[k] : null),
        setItem: (k: string, v: string) => { store[k] = v; },
      };
    },
  };
  const doc = { documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; } } };
  new Function('window', 'document', 'location', 'URLSearchParams', PALETTE_PREVIEW_SCRIPT)(win, doc, win.location, URLSearchParams);
  return { attrs, store };
}

describe('the preview switch (temporary)', () => {
  it('applies ?palette=warm and remembers it for the tab', () => {
    const r = run('?palette=warm');
    expect(r.attrs['data-palette']).toBe('warm');
    expect(Object.values(r.store)).toEqual(['warm']);
  });
  it('uses the remembered scheme on the next page', () => {
    const first = run('?palette=classic');
    expect(run('', first.store).attrs['data-palette']).toBe('classic');
  });
  it('a new value replaces the remembered one, and teal switches back', () => {
    const first = run('?palette=warm');
    const second = run('?palette=teal', first.store);
    expect(second.attrs['data-palette']).toBe('teal');
    expect(Object.values(second.store)).toEqual(['teal']);
  });
  it.each(['teal', 'warm', 'classic'])('applies ?palette=%s', (p) => expect(run(`?palette=${p}`).attrs['data-palette']).toBe(p));
  it('ignores unknown values and the keys of removed schemes', () => {
    for (const old of ['red', 'green', 'blue', 'warm-green']) {
      const r = run(`?palette=${old}`);
      expect(r.attrs, old).toEqual({});
      expect(r.store, old).toEqual({});
      // A removed scheme that a tab still remembers is ignored too.
      expect(run('', { 'fra-palette': old }).attrs, old).toEqual({});
    }
    expect(run('?palette=red', { 'fra-palette': 'warm' }).attrs['data-palette']).toBe('warm');
    expect(run('', { 'fra-palette': '"><script>' }).attrs).toEqual({});
  });
  it('does nothing without a query or a stored value', () => {
    expect(run('').attrs).toEqual({});
  });
  it('still applies the query when the browser blocks sessionStorage', () => {
    expect(run('?palette=warm', {}, { noStorage: true }).attrs['data-palette']).toBe('warm');
    expect(run('', {}, { noStorage: true }).attrs).toEqual({});
  });
  it('is small', () => expect(PALETTE_PREVIEW_SCRIPT.length).toBeLessThan(480));
});

// Reads dist/, so run `npm run build` first.
describe('the built pages', () => {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const pages = ['zh-tw/index.html', 'ja/index.html', 'en/about/roster/index.html'];
  it.skipIf(!existsSync(dist))('carry the switch in <head>, before the stylesheet, and no visible control', () => {
    for (const p of pages) {
      const html = readFileSync(dist + p, 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      const at = head.indexOf("'fra-palette'");
      expect(at, p).toBeGreaterThan(-1);
      const sheet = head.search(/<link[^>]+rel="stylesheet"|<style/);
      if (sheet > -1) expect(at, p).toBeLessThan(sheet);
      const body = html.slice(html.indexOf('<body'));
      expect(body, p).not.toMatch(/palette/i);
    }
  });
  it.skipIf(!existsSync(dist) || !!process.env.FRA_PALETTE)('default to teal: <html> has no data-palette', () => {
    for (const p of pages) expect(readFileSync(dist + p, 'utf8')).not.toMatch(/<html[^>]*data-palette/);
  });
});
