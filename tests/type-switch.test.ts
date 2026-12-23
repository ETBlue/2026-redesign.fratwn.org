// TEMPORARY, with the serif type trial (src/lib/type.ts).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TYPES, DEFAULT_TYPE, SERIF_SETS, resolveType, typeAttr, serifSets, typePreviewScript } from '../src/lib/type';
import { SERIF_FONTS, serifCss, serifFontFiles } from '../src/lib/type-fonts';
import { PALETTE_PREVIEW_SCRIPT } from '../src/lib/palette';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');

describe('the type of a build', () => {
  it('knows two types, sans first', () => {
    expect(TYPES).toEqual(['sans', 'serif']);
    expect(DEFAULT_TYPE).toBe('sans');
  });
  it('FRA_TYPE=serif selects the serif; nothing or an unknown value gives sans', () => {
    expect(resolveType('serif')).toBe('serif');
    for (const v of [undefined, '', 'sans', 'SERIF', 'mono']) expect(resolveType(v)).toBe('sans');
  });
  it('sets no attribute for sans', () => {
    expect(typeAttr('sans')).toBeUndefined();
    expect(typeAttr('serif')).toBe('serif');
  });
  it('every locale gets the TW faces, ja also the Japanese, en also the Latin', () => {
    expect(serifSets('zh-tw')).toEqual(['tc']);
    expect(serifSets('ja')).toEqual(['jp', 'tc']);
    expect(serifSets('en')).toEqual(['latin', 'tc']);
  });
});

/** Runs the inline scripts against a fake page and returns what they did. */
function run(search: string, stored: Record<string, string> = {}, opts: { noStorage?: boolean; built?: string; linked?: boolean; palette?: boolean } = {}) {
  const attrs: Record<string, string> = opts.built ? { 'data-type': opts.built } : {};
  const store = { ...stored };
  let written = '';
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
  const doc = {
    documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; }, getAttribute: (k: string) => attrs[k] ?? null },
    write: (html: string) => { written += html; },
  };
  const scripts = [...(opts.palette ? [PALETTE_PREVIEW_SCRIPT] : []), typePreviewScript(['/b/fonts/tc.css', '/b/fonts/latin.css'], opts.linked)];
  for (const s of scripts) new Function('window', 'document', 'location', 'URLSearchParams', s)(win, doc, win.location, URLSearchParams);
  return { attrs, store, written };
}

describe('the ?type= preview switch', () => {
  it('does nothing without a query or a stored value: no attribute, no stylesheet', () => {
    expect(run('')).toEqual({ attrs: {}, store: {}, written: '' });
  });
  it('?type=serif sets the attribute, links the font stylesheets and remembers it for the tab', () => {
    const r = run('?type=serif');
    expect(r.attrs['data-type']).toBe('serif');
    expect(r.store).toEqual({ 'fra-type': 'serif' });
    expect(r.written).toBe('<link rel="stylesheet" href="/b/fonts/tc.css"><link rel="stylesheet" href="/b/fonts/latin.css">');
  });
  it('the next page in the tab keeps the serif', () => {
    const r = run('', run('?type=serif').store);
    expect(r.attrs['data-type']).toBe('serif');
    expect(r.written).toContain('/b/fonts/tc.css');
  });
  it('?type=sans goes back: no stylesheet', () => {
    const r = run('?type=sans', run('?type=serif').store);
    expect(r.attrs['data-type']).toBe('sans');
    expect(r.store).toEqual({ 'fra-type': 'sans' });
    expect(r.written).toBe('');
  });
  it('ignores unknown values', () => {
    expect(run('?type=mono')).toEqual({ attrs: {}, store: {}, written: '' });
    expect(run('', { 'fra-type': '"><script>' })).toMatchObject({ attrs: {}, written: '' });
    expect(run('?type=mono', { 'fra-type': 'serif' }).attrs['data-type']).toBe('serif');
  });
  it('still applies the query when the browser blocks sessionStorage', () => {
    expect(run('?type=serif', {}, { noStorage: true }).attrs['data-type']).toBe('serif');
    expect(run('', {}, { noStorage: true }).attrs).toEqual({});
  });
  it('combines with ?palette=', () => {
    const r = run('?palette=warm&type=serif', {}, { palette: true });
    expect(r.attrs).toEqual({ 'data-palette': 'warm', 'data-type': 'serif' });
    expect(r.store).toEqual({ 'fra-palette': 'warm', 'fra-type': 'serif' });
    const next = run('?palette=classic', r.store, { palette: true });
    expect(next.attrs).toEqual({ 'data-palette': 'classic', 'data-type': 'serif' });
  });
  it('in a build with FRA_TYPE=serif the layout links the stylesheets, so the script writes none; ?type=sans still goes back', () => {
    expect(run('', {}, { built: 'serif', linked: true })).toMatchObject({ attrs: { 'data-type': 'serif' }, written: '' });
    expect(run('?type=sans', {}, { built: 'serif', linked: true }).attrs['data-type']).toBe('sans');
  });
  it('the written markup cannot close the script element', () => {
    expect(typePreviewScript(['/x.css'])).not.toContain('<');
  });
});

describe('the font stylesheets', () => {
  it('three families, two weights each, and one italic for Latin', () => {
    expect(SERIF_FONTS.tc).toMatchObject({ family: 'Noto Serif TC', styles: ['400', '700'] });
    expect(SERIF_FONTS.jp).toMatchObject({ family: 'Noto Serif JP', styles: ['400', '700'] });
    expect(SERIF_FONTS.latin).toMatchObject({ family: 'Spectral', styles: ['400', '400-italic', '700'] });
  });
  for (const set of SERIF_SETS) {
    it(`${set}: every file is a woff2 on this site, split by unicode-range, with font-display: swap`, () => {
      const css = serifCss(set, '/base');
      const faces = css.match(/@font-face\{[^}]+\}/g)!;
      expect(faces.length).toBeGreaterThanOrEqual(10);
      for (const f of faces) {
        expect(f).toContain(`font-family:'${SERIF_FONTS[set].family}'`);
        expect(f).toContain('font-display:swap');
        expect(f).toMatch(/src:url\(\/base\/fonts\/[\w-]+\.woff2\) format\('woff2'\)/);
        expect(f).toContain('unicode-range:');
      }
      expect(css).not.toMatch(/https?:|\.woff\)|\.\/files/);
    });
  }
  it('every named file exists in its package', () => {
    const files = serifFontFiles();
    expect(files.length).toBeGreaterThan(400);
    for (const f of files) expect(existsSync(f.path), f.name).toBe(true);
  });
  it('the packages are under the SIL Open Font License', () => {
    for (const { pkg } of Object.values(SERIF_FONTS)) expect(JSON.parse(read(`../node_modules/${pkg}/package.json`)).license, pkg).toBe('OFL-1.1');
  });
});

describe('display text and reading text', () => {
  const tokens = read('../src/styles/tokens.css');
  const base = read('../src/styles/base.css');
  it('--display is the sans by default', () => {
    expect(tokens).toContain(':root, :lang(ja), :lang(en), [lang|="zh"] { --display: var(--sans); }');
  });
  it('the web serif families lead a stack only under data-type="serif"', () => {
    // A rule that puts a web serif first in a stack, or names Spectral, is a rule of the trial.
    for (const css of [tokens, base]) {
      const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
      for (const m of rules.matchAll(/([^{}]*)\{[^{}]*(?:: 'Noto Serif (?:TC|JP)'|'Spectral')[^{}]*\}/g)) expect(m[1]).toContain('[data-type="serif"]');
    }
    expect(tokens).toMatch(/:root\[data-type="serif"\] \{[^}]*--tw-serif: 'Noto Serif TC'/);
    expect(tokens).toMatch(/:root\[data-type="serif"\] :lang\(ja\) \{[^}]*--display: 'Noto Serif JP'/);
    expect(tokens).toMatch(/:root\[data-type="serif"\] :lang\(en\) \{[^}]*--display: 'Spectral'/);
  });
  it('the stylesheets hold no @font-face: the fonts come from /fonts/*.css only', () => {
    expect(tokens + base).not.toContain('@font-face');
  });
  const display = base.match(/:is\(([^{]*)\) \{\s*font-family: var\(--display\);/)![1].split(',').map((s) => s.trim());
  it('display text takes --display: slogan, titles, headings, event titles, large numerals', () => {
    for (const sel of ['.slogan-headline', '.page-title', '.block-title', '.listing-title', '.event h1', '.home-mission p', '.card-title', '.hero-title', '.card-date-day', '.day-date', '.event-body h2']) expect(display, sel).toContain(sel);
  });
  it('reading text and controls do not: body, menus, buttons, breadcrumb, meta', () => {
    for (const sel of display) expect(sel).not.toMatch(/^body$|nav|button|breadcrumb|footer|meta|\.day-text|\.support|\.tab/);
    expect(base).toMatch(/body \{[^}]*font-family: var\(--sans\);/);
  });
  it('the serif has its own weights: the slogan keeps two tones', () => {
    expect(base).toContain(':root[data-type="serif"] .slogan-headline strong { font-weight: 700; }');
    expect(base).toContain(':root[data-type="serif"] .slogan-rest { font-weight: 400; }');
  });
});

// Reads dist/, so run `npm run build` first.
describe('the built pages', () => {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const built = existsSync(dist + 'fonts');
  const pages = ['zh-tw/index.html', 'ja/index.html', 'en/about/roster/index.html'];
  it.skipIf(!built || !!process.env.FRA_TYPE)('with the default type a page links no font stylesheet and no font file', () => {
    for (const p of pages) {
      const html = readFileSync(dist + p, 'utf8');
      expect(html, p).not.toMatch(/<html[^>]*data-type/);
      expect(html, p).not.toMatch(/<link[^>]+fonts\//);
      expect(html, p).not.toMatch(/\.woff2|@font-face|fonts\.googleapis|fonts\.gstatic/);
      // The only mention of the fonts is inside the switch, which runs for ?type=serif.
      const mentions = html.match(/\/fonts\/\w+\.css/g) ?? [];
      const script = html.match(/<script>\(function\(\)\{var k='fra-type'.*?<\/script>/s)![0];
      expect(script.match(/\/fonts\/\w+\.css/g) ?? []).toEqual(mentions);
      const body = html.slice(html.indexOf('<body'));
      expect(body, p).not.toMatch(/fra-type|data-type/);
    }
  });
  it.skipIf(!built)('the switch stands in <head> before the stylesheet, with the right fonts for the locale', () => {
    const fonts = (p: string) => (readFileSync(dist + p, 'utf8').match(/fonts\/(\w+)\.css/g) ?? []).map((s) => s.slice(6, -4));
    expect(fonts('zh-tw/index.html')).toEqual(['tc']);
    expect(fonts('ja/index.html')).toEqual(['jp', 'tc']);
    expect(fonts('en/index.html')).toEqual(['latin', 'tc']);
    const html = readFileSync(dist + 'zh-tw/index.html', 'utf8');
    const head = html.slice(0, html.indexOf('</head>'));
    const at = head.indexOf("'fra-type'");
    expect(at).toBeGreaterThan(-1);
    const sheet = head.search(/<link[^>]+rel="stylesheet"|<style/);
    if (sheet > -1) expect(at).toBeLessThan(sheet);
  });
  it.skipIf(!built)('the font files and the three stylesheets are in the site', () => {
    const files = readdirSync(dist + 'fonts');
    expect(files.filter((f) => f.endsWith('.css')).sort()).toEqual(['jp.css', 'latin.css', 'tc.css']);
    expect(files.filter((f) => f.endsWith('.woff2'))).toHaveLength(serifFontFiles().length);
    expect(readFileSync(dist + 'fonts/tc.css', 'utf8')).toContain('/2026-redesign.fratwn.org/fonts/noto-serif-tc-');
  });
});
