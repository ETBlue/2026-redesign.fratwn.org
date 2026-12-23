// TEMPORARY, with src/lib/hero-variant.ts: the two banner forms of the
// name row on the home hero, behind ?hero=. Remove it when one form is chosen.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { HERO_VARIANTS, HERO_BANNER, HERO_PREVIEW_SCRIPT } from '../src/lib/hero-variant';
import { LOCALES } from '../src/lib/locale';

function run(search: string, stored: Record<string, string> = {}, opts: { noStorage?: boolean } = {}) {
  const attrs: Record<string, string> = {};
  const store = { ...stored };
  const win = {
    location: { search },
    get sessionStorage() {
      if (opts.noStorage) throw new Error('blocked');
      return { getItem: (k: string) => (k in store ? store[k] : null), setItem: (k: string, v: string) => { store[k] = v; } };
    },
  };
  const doc = { documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; } } };
  new Function('window', 'document', 'location', 'URLSearchParams', HERO_PREVIEW_SCRIPT)(win, doc, win.location, URLSearchParams);
  return { attrs, store };
}

describe('the ?hero= switch (temporary)', () => {
  it('knows the row as it is and two banners', () => expect([...HERO_VARIANTS]).toEqual(['row', 'banner-a', 'banner-b']));
  it.each(['banner-a', 'banner-b'])('applies ?hero=%s and remembers it for the tab', (v) => {
    const r = run(`?hero=${v}`);
    expect(r.attrs['data-hero']).toBe(v);
    expect(run('', r.store).attrs['data-hero']).toBe(v);
  });
  it('?hero=row goes back to the row', () => {
    const first = run('?hero=banner-b');
    const second = run('?hero=row', first.store);
    expect(second.attrs['data-hero']).toBe('row');
    expect(run('', second.store).attrs['data-hero']).toBe('row');
  });
  it('does nothing without a value, and ignores unknown values', () => {
    expect(run('').attrs).toEqual({});
    expect(run('?hero=banner-c').attrs).toEqual({});
    expect(run('', { 'fra-hero': '"><script>' }).attrs).toEqual({});
    expect(run('?hero=x', { 'fra-hero': 'banner-a' }).attrs['data-hero']).toBe('banner-a');
  });
  it('does not touch the colour scheme', () => expect(run('?hero=banner-a&palette=warm').attrs).toEqual({ 'data-hero': 'banner-a' }));
  it('works when the browser blocks sessionStorage', () => expect(run('?hero=banner-a', {}, { noStorage: true }).attrs['data-hero']).toBe('banner-a'));
  it('is small', () => expect(HERO_PREVIEW_SCRIPT.length).toBeLessThan(480));
});

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const css = readFileSync(fileURLToPath(new URL('../src/styles/base.css', import.meta.url)), 'utf8');
const tokens = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');

describe('the banner colours', () => {
  it('the white name on the banner teal is 3:1 or better (large text)', () => {
    expect(contrast('#ffffff', HERO_BANNER)).toBeGreaterThanOrEqual(3);
  });
  it('the banner teal is the hue of the printed banner (#00a89c), no more than a little darker', () => {
    const [, g, b] = [1, 3, 5].map((i) => parseInt(HERO_BANNER.slice(i, i + 2), 16));
    expect(HERO_BANNER.slice(1, 3)).toBe('00');
    expect(Math.abs(b / g - 0x9c / 0xa8)).toBeLessThan(0.01);
    expect(0xa8 - g).toBeLessThanOrEqual(8);
  });
  it('the stylesheet uses that colour, the same in every scheme', () => {
    expect(tokens).not.toContain('--banner');
    expect(css.match(/--banner:/g)).toHaveLength(1);
    expect(css).toContain(`:root[data-hero^="banner"] { --banner: ${HERO_BANNER}; }`);
  });
  it('the mission line stays outside the banner, so no small text stands on it', () => {
    expect(css).not.toMatch(/data-hero[^{]*\.home-mission[^{]*\{[^}]*var\(--banner\)/);
  });
  it('in a banner form the primary button is not teal', () => {
    const rule = css.match(/\[data-hero\^="banner"\] \.home-links a:first-child \{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toContain('var(--ink)');
    expect(rule).not.toMatch(/--table/);
    for (const ink of ['#0e2627', '#121c2e', '#12161c']) expect(contrast('#ffffff', ink)).toBeGreaterThanOrEqual(4.5);
  });
});

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
describe.skipIf(!existsSync(`${dist}zh-tw/index.html`))('the name row as built', () => {
  it.each(LOCALES.map((l) => [l]))('%s: still the one h1, with the name as its only text; the logo is the unchanged file, with no text', (locale) => {
    const d = parseHTML(readFileSync(`${dist}${locale}/index.html`, 'utf8')).document;
    expect(d.querySelectorAll('h1')).toHaveLength(1);
    const h1 = d.querySelector('h1.home-name')!;
    const logo = h1.querySelector('img.home-banner-logo')!;
    expect(logo.getAttribute('alt')).toBe('');
    expect(logo.getAttribute('src')).toMatch(/FRAlogo\.[\w-]+\.png$/);
    expect(Number(logo.getAttribute('width')) / Number(logo.getAttribute('height'))).toBeCloseTo(1, 1);
    expect(h1.textContent!.replace(/\s+/g, ' ').trim()).toBe({ 'zh-tw': '福和會', ja: '福和会', en: 'Formosa Republican Association' }[locale]);
    expect(d.querySelector('head')!.innerHTML).toContain("'fra-hero'");
  });
  it('the logo shows only in the second banner form', () => {
    expect(css).toMatch(/\.home-banner-logo \{ display: none; \}/);
    expect(css).toMatch(/\[data-hero="banner-b"\][^{]*\.home-banner-logo[^{]*\{[^}]*display: block/);
  });
});
