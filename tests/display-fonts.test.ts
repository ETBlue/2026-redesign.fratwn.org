// The display type: which text is display text, and the font files the build makes for it.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISPLAY_CLASSES, DISPLAY_INSIDE, NOT_DISPLAY, STACKS, displayChars, facesFor, unicodeRange, parseUnicodeRange } from '../integrations/display-text.mjs';
import { FAMILIES, SOURCES, PLACEHOLDER, CORE_PAGES } from '../integrations/display-fonts.mjs';
import { BUILT } from './built-site';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const cps = (s: string) => new Set([...s].map((c) => c.codePointAt(0)!));
const text = (set: Set<number> | undefined) => String.fromCodePoint(...[...(set ?? [])].sort((a, b) => a - b));

describe('display text on a page', () => {
  const chars = (html: string) => Object.fromEntries([...displayChars(html)].map(([k, s]) => [k, text(s)]));
  it('takes the text of a display class, by its weight', () => {
    expect(chars('<h2 class="block-title">甲乙</h2><h3 class="card-title">丙</h3><p>丁</p>')).toEqual({ 'zh-400': '乙甲', 'zh-700': '丙' });
  });
  it('takes a tag inside a class: the h1 of an event, a heading in a body', () => {
    expect(chars('<article class="event"><h1>甲</h1><div class="event-body"><h2>乙</h2><p>丙</p></div></article><h1>丁</h1>')).toEqual({ 'zh-400': '甲', 'zh-700': '乙' });
  });
  it('strong is heavy, but not inside the value points', () => {
    expect(chars('<p class="slogan-headline"><strong>甲</strong><span>乙</span></p>')).toEqual({ 'zh-700': '甲', 'zh-400': '乙' });
    expect(chars('<ul class="home-points"><li><strong>甲</strong>乙</li></ul>')).toEqual({ 'zh-400': '乙甲' });
  });
  it('follows the language of the nearest lang attribute', () => {
    expect(chars('<html lang="ja"><h2 class="block-title">あ<span lang="zh-Hant">甲</span></h2></html>')).toEqual({ 'ja-400': 'あ', 'zh-400': '甲' });
    expect(chars('<html lang="en"><h2 class="block-title">Ab</h2></html>')).toEqual({ 'en-400': 'Ab' });
  });
  it('a quotation is italic', () => {
    expect(chars('<html lang="en"><figure class="values-quote"><blockquote><p>Ab</p></blockquote><figcaption>c</figcaption></figure></html>')).toEqual({ 'en-400i': 'Ab' });
  });
  it('keeps the space, and counts a line break as a space', () => {
    expect(chars('<h2 class="block-title">a b\nc</h2>')).toEqual({ 'zh-400': ' abc' });
  });
  it('leaves out reading text inside display text, scripts and drawings', () => {
    expect(chars('<h2 class="person-name"><span>甲</span><span class="person-dates">乙</span><script>x</script><svg><text>y</text></svg></h2>')).toEqual({ 'zh-700': '甲' });
  });
  it('each character goes to the first family of its language that holds it', () => {
    const covers = (family: string, cp: number) => ({ tc: '甲乙A', jp: 'あ甲呉', latin: 'Ab ' } as Record<string, string>)[family].includes(String.fromCodePoint(cp));
    const { faces, missing } = facesFor(new Map([['zh-400', cps('甲呉')], ['ja-700', cps('あ甲乙')], ['en-400i', cps('A b乙')], ['en-400', cps('☃')]]), covers);
    expect(Object.fromEntries([...faces].map(([k, s]) => [k, text(s)]))).toEqual({ 'tc-400': '乙甲', 'jp-400': '呉', 'jp-700': 'あ甲', 'tc-700': '乙', 'latin-400i': ' Ab' });
    expect(text(missing)).toBe('☃');
  });
  it('writes and reads a unicode-range', () => {
    const set = cps('abcx甲');
    expect(unicodeRange(set)).toBe('U+61-63,U+78,U+7532');
    expect(parseUnicodeRange(unicodeRange(set))).toEqual(set);
  });
});

describe('display text and reading text in the stylesheet', () => {
  const base = read('../src/styles/base.css');
  const tokens = read('../src/styles/tokens.css');
  const list = base.match(/:is\(([^{]*)\) \{\s*font-family: var\(--display\);/)![1].split(',').map((s) => s.trim());
  it('the build collects characters for exactly the selectors that take --display', () => {
    const fromRules = [...Object.keys(DISPLAY_CLASSES).map((c) => `.${c}`), ...DISPLAY_INSIDE.flatMap(([cls, tags]) => (tags as string[]).map((t) => `.${cls} ${t}`))];
    expect([...list].sort()).toEqual(fromRules.sort());
  });
  it('display text: slogan, titles, headings, event titles, value points, quotations, large numerals', () => {
    for (const sel of ['.slogan-headline', '.page-title', '.block-title', '.event h1', '.home-mission p', '.card-title', '.hero-title', '.home-points', '.values-quote p', '.card-date-day', '.day-area-heading', '.event-body h2']) expect(list, sel).toContain(sel);
  });
  it('reading text and controls keep the sans: body, menus, buttons, breadcrumb, meta, lists', () => {
    for (const sel of list) expect(sel).not.toMatch(/^body$|nav|button|breadcrumb|footer|meta|\.day-text|\.support|\.tab|opinion/);
    expect(base).toMatch(/body \{[^}]*font-family: var\(--sans\);/);
    for (const cls of NOT_DISPLAY) expect(base).toMatch(new RegExp(`\\.${cls} \\{ font-family: var\\(--sans\\);`));
  });
  it('long reading text keeps a serif of the device, not the web font', () => {
    expect(base).toMatch(/\.event-body \{[^}]*font-family: var\(--serif\);/);
    expect(base).toContain('.day-text { font-family: var(--serif); }');
    expect(tokens).not.toMatch(/--(?:tw-)?serif:[^;]*FRA Display/);
  });
  it('each language has its stack, in the order the build assumes', () => {
    const families = (value: string) => [...value.matchAll(/'FRA Display (\w+)'/g)].map((m) => m[1].toLowerCase());
    const stack = (sel: string) => families(tokens.match(new RegExp(`${sel} \\{[^}]*--display: ([^;]+);`))![1]);
    expect(families(tokens.match(/--tw-display: ([^;]+);/)![1])).toEqual(STACKS.zh);
    expect(tokens).toContain('[lang|="zh"] { --display: var(--tw-display); }');
    expect(stack(':lang\\(ja\\)')).toEqual(STACKS.ja);
    expect(stack(':lang\\(en\\)')).toEqual(STACKS.en);
    expect(Object.values(FAMILIES)).toEqual(['FRA Display TC', 'FRA Display JP', 'FRA Display Latin']);
  });
  it('display text has two weights only', () => {
    expect(new Set(Object.values(DISPLAY_CLASSES))).toEqual(new Set([400, 700]));
    expect(base).toContain('.home-intro .slogan-headline strong { font-weight: 700;');
    expect(base).toContain('.home-points strong { font-weight: 400; }');
  });
  it('the stylesheets hold no @font-face and no type switch', () => {
    expect(tokens + base).not.toMatch(/@font-face|data-type/);
  });
  it('the full fonts are under the SIL Open Font License', () => {
    for (const pkg of ['noto-serif-tc', 'noto-serif-jp', 'spectral']) {
      expect(JSON.parse(read(`../node_modules/@expo-google-fonts/${pkg}/package.json`)).license, pkg).toContain('OFL-1.1');
    }
    for (const [face, path] of Object.entries(SOURCES)) expect(existsSync(path), face).toBe(true);
  });
});

// Reads dist/, so run `npm run build` first.
describe('the built site', () => {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  const built = existsSync(join(dist, 'fonts/manifest.json'));
  // The base path of the build in dist/: `''` at the root of a domain.
  const BASE = BUILT.prefix;
  const BUDGET = 300 * 1024;
  type FontFile = { file: string; face: string; family: string; weight: number; italic: boolean; group: string; bytes: number; chars: number; range: string };
  const manifest = built ? JSON.parse(readFileSync(join(dist, 'fonts/manifest.json'), 'utf8')) as { css: string; missing: string[]; files: FontFile[]; bytes: number; pagesWithDisplayText: number; pagesLinked: number } : null;
  const pages: string[] = [];
  if (built) (function walk(d: string) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(p); } })(dist);

  it.skipIf(!built)('the stylesheet declares each font file once, as woff2 on this site, with swap and a unicode-range', () => {
    const css = readFileSync(join(dist, 'fonts', manifest!.css), 'utf8');
    const faces = css.match(/@font-face\{[^}]+\}/g)!;
    expect(faces).toHaveLength(manifest!.files.length);
    for (const f of manifest!.files) {
      const rule = faces.find((r) => r.includes(f.file))!;
      expect(rule, f.file).toContain(`font-family:'${FAMILIES[f.family as keyof typeof FAMILIES]}'`);
      expect(rule).toContain(`font-weight:${f.weight}`);
      expect(rule).toContain(`font-style:${f.italic ? 'italic' : 'normal'}`);
      expect(rule).toContain('font-display:swap');
      expect(rule).toContain(`src:url(${BASE}/fonts/${f.file}) format('woff2')`);
      expect(parseUnicodeRange(rule.match(/unicode-range:([^}]+)/)![1]).size).toBe(f.chars);
      expect(statSync(join(dist, 'fonts', f.file)).size).toBe(f.bytes);
      expect(f.file).toMatch(/^[a-z]+-\d+i?-(core|rest)\.[0-9a-f]{8}\.woff2$/);
    }
    expect(css).not.toMatch(/https?:/);
  });
  it.skipIf(!built)('the fonts folder holds these files and nothing else', () => {
    expect(readdirSync(join(dist, 'fonts')).sort()).toEqual([manifest!.css, 'manifest.json', ...manifest!.files.map((f) => f.file)].sort());
  });
  it.skipIf(!built)('core and rest of one face share no character', () => {
    for (const core of manifest!.files.filter((f) => f.group === 'core')) {
      const rest = manifest!.files.find((f) => f.face === core.face && f.group === 'rest');
      if (!rest) continue;
      const a = parseUnicodeRange(core.range);
      for (const cp of parseUnicodeRange(rest.range)) expect(a.has(cp), `${core.face} U+${cp.toString(16)}`).toBe(false);
    }
  });
  it.skipIf(!built)('every display character is in one of the three families', () => expect(manifest!.missing).toEqual([]));

  // The test that catches a missing character after a content change.
  it.skipIf(!built)('every display character on every page is in a declared font file of its language and weight, and the page links it', () => {
    const ranges = new Map<string, Set<number>>(); // face → code points
    const fileOf = new Map<string, FontFile[]>();
    for (const f of manifest!.files) {
      if (!ranges.has(f.face)) { ranges.set(f.face, new Set()); fileOf.set(f.face, []); }
      const set = parseUnicodeRange(f.range);
      for (const cp of set) ranges.get(f.face)!.add(cp);
      fileOf.get(f.face)!.push({ ...f, set } as FontFile & { set: Set<number> });
    }
    const covers = (family: string, cp: number) => ['400', '700', '400i', '700i'].some((s) => ranges.get(`${family}-${s}`)?.has(cp));
    let withText = 0;
    const problems: string[] = [];
    for (const page of pages) {
      const html = readFileSync(page, 'utf8');
      expect(html.includes(PLACEHOLDER), page).toBe(false);
      const chars = displayChars(html);
      if (!chars.size) continue;
      withText++;
      const name = page.slice(dist.length);
      const { faces, missing } = facesFor(chars, covers);
      if (missing.size) problems.push(`${name}: in no font: ${text(missing)}`);
      if (!html.includes(`<link rel="stylesheet" href="${BASE}/fonts/${manifest!.css}">`)) problems.push(`${name}: no font stylesheet`);
      for (const [face, set] of faces) {
        const lacking = [...set].filter((cp) => !ranges.get(face)?.has(cp));
        if (lacking.length) problems.push(`${name}: ${face} lacks ${String.fromCodePoint(...lacking)}`);
        for (const f of fileOf.get(face) ?? []) {
          const used = [...set].some((cp) => (f as FontFile & { set: Set<number> }).set.has(cp));
          const preloaded = html.includes(`<link rel="preload" as="font" type="font/woff2" href="${BASE}/fonts/${f.file}" crossorigin>`);
          if (used !== preloaded) problems.push(`${name}: ${f.file} is ${used ? 'used but not preloaded' : 'preloaded but not used'}`);
        }
      }
    }
    expect(problems.slice(0, 20)).toEqual([]);
    expect(withText).toBe(manifest!.pagesWithDisplayText);
    expect(withText).toBeGreaterThan(6000);
  }, 180_000);

  const fontLinks = (html: string) => [...html.matchAll(/<link rel="preload" as="font"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  it.skipIf(!built)('a first visit to a home page downloads at most 300 kB of fonts, and only core files', () => {
    for (const locale of ['zh-tw', 'ja', 'en']) {
      const links = fontLinks(readFileSync(join(dist, locale, 'index.html'), 'utf8'));
      expect(links.length, locale).toBeGreaterThanOrEqual(2);
      const files = links.map((l) => manifest!.files.find((f) => `${BASE}/fonts/${f.file}` === l)!);
      for (const f of files) expect(f.group, `${locale} ${f.file}`).toBe('core');
      expect(files.reduce((n, f) => n + f.bytes, 0), locale).toBeLessThanOrEqual(BUDGET);
    }
  });
  it.skipIf(!built)('no page loads more than 400 kB of fonts, and all fonts of the site are under 1 MB', () => {
    const size = new Map(manifest!.files.map((f) => [`${BASE}/fonts/${f.file}`, f.bytes]));
    let worst = 0;
    for (const page of pages) worst = Math.max(worst, fontLinks(readFileSync(page, 'utf8')).reduce((n, l) => n + size.get(l)!, 0));
    expect(worst).toBeLessThanOrEqual(400 * 1024);
    expect(manifest!.bytes).toBeLessThanOrEqual(1024 * 1024);
  }, 120_000);
  it.skipIf(!built)('no font request leaves this site', () => {
    for (const p of ['zh-tw/index.html', 'ja/index.html', 'en/index.html', 'en/about/roster/index.html']) {
      const html = readFileSync(join(dist, p), 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      for (const m of head.matchAll(/<link[^>]+href="([^"]+)"[^>]*>/g)) {
        if (/rel="(?:canonical|alternate)"/.test(m[0])) continue;
        expect(m[1].startsWith(`${BASE}/`) && !m[1].startsWith('//'), `${p}: ${m[1]}`).toBe(true);
      }
      expect(html).not.toMatch(/fonts\.googleapis|fonts\.gstatic|use\.typekit/);
    }
  });
  it.skipIf(!built)('core is what the home pages use, and what many pages share', () => {
    expect(CORE_PAGES).toBe(20);
    const core = (face: string) => parseUnicodeRange(manifest!.files.find((f) => f.face === face && f.group === 'core')!.range);
    for (const cp of cps('保守價值')) expect(core('tc-700').has(cp)).toBe(true);
    for (const cp of cps('並非守舊 0123456789')) expect(core('tc-400').has(cp)).toBe(true);
  });
});
