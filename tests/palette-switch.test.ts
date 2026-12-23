// The six colour schemes and the temporary preview switch (src/lib/palette.ts).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PALETTES, DEFAULT_PALETTE, resolvePalette, paletteAttr, PALETTE_PREVIEW_SCRIPT } from '../src/lib/palette';

describe('the build-time scheme', () => {
  it('knows six schemes, green first', () => {
    expect(PALETTES).toEqual(['green', 'blue', 'teal', 'warm', 'warm-green', 'classic']);
    expect(DEFAULT_PALETTE).toBe('green');
  });
  it('reads FRA_PALETTE', () => {
    expect(resolvePalette('blue')).toBe('blue');
    expect(resolvePalette('teal')).toBe('teal');
    expect(resolvePalette('warm')).toBe('warm');
    expect(resolvePalette('warm-green')).toBe('warm-green');
    expect(resolvePalette('classic')).toBe('classic');
    expect(resolvePalette('green')).toBe('green');
  });
  it('falls back to green for nothing or an unknown value', () => {
    expect(resolvePalette(undefined)).toBe('green');
    expect(resolvePalette('')).toBe('green');
    expect(resolvePalette('navy')).toBe('green');
    expect(resolvePalette('BLUE')).toBe('green');
  });
  it('sets no attribute for green, so green is the default when nothing is set', () => {
    expect(paletteAttr('green')).toBeUndefined();
    expect(paletteAttr('blue')).toBe('blue');
    expect(paletteAttr('teal')).toBe('teal');
    expect(paletteAttr('warm')).toBe('warm');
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
  it('applies ?palette=blue and remembers it for the tab', () => {
    const r = run('?palette=blue');
    expect(r.attrs['data-palette']).toBe('blue');
    expect(Object.values(r.store)).toEqual(['blue']);
  });
  it('keeps the remembered scheme on the next page', () => {
    const first = run('?palette=teal');
    expect(run('', first.store).attrs['data-palette']).toBe('teal');
  });
  it('a new value replaces the remembered one, and green switches back', () => {
    const first = run('?palette=teal');
    const second = run('?palette=green', first.store);
    expect(second.attrs['data-palette']).toBe('green');
    expect(Object.values(second.store)).toEqual(['green']);
  });
  it.each(['warm', 'warm-green', 'classic'])('applies ?palette=%s', (p) => expect(run(`?palette=${p}`).attrs['data-palette']).toBe(p));
  it('ignores unknown values', () => {
    const r = run('?palette=red');
    expect(r.attrs).toEqual({});
    expect(r.store).toEqual({});
    expect(run('?palette=red', { 'fra-palette': 'blue' }).attrs['data-palette']).toBe('blue');
    expect(run('', { 'fra-palette': '"><script>' }).attrs).toEqual({});
  });
  it('does nothing without a query or a stored value', () => {
    expect(run('').attrs).toEqual({});
  });
  it('still applies the query when the browser blocks sessionStorage', () => {
    expect(run('?palette=blue', {}, { noStorage: true }).attrs['data-palette']).toBe('blue');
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
  it.skipIf(!existsSync(dist) || !!process.env.FRA_PALETTE)('default to green: <html> has no data-palette', () => {
    for (const p of pages) expect(readFileSync(dist + p, 'utf8')).not.toMatch(/<html[^>]*data-palette/);
  });
});
