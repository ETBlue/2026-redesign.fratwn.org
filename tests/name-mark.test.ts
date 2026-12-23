// The name as a wordmark (src/lib/brand.ts, NameMark.astro): 福和會 in 魏碑體,
// and the English name in blackletter on English pages.
// The page tests read dist/, so run `npm run build` first.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { NAME_MARK, NAME_MARK_EN } from '../src/lib/brand';

const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

describe('the wordmark data', () => {
  it('is the same three outlines, one per character', () => {
    expect(NAME_MARK.paths).toHaveLength(3);
    expect(NAME_MARK.paths.map(sha)).toEqual(['27b9496b6d3606c1', '7b55e7141543ce29', '59a98397e2378f6b']);
  });
  it('holds path commands and numbers only', () => {
    for (const d of NAME_MARK.paths) expect(d).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\- ]+$/);
  });
  it('keeps the drawing\'s own view box, and an ink box inside it', () => {
    expect(NAME_MARK.viewBox).toBe('0 0 317 98');
    const { x, y, width, height } = NAME_MARK.ink;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(317);
    expect(y + height).toBeLessThanOrEqual(98);
  });
});

describe('the English wordmark data', () => {
  it('is the same two outlines, with the even-odd fill rule', () => {
    expect(NAME_MARK_EN.paths.map(sha)).toEqual(['5d1cea561c0fe452', 'cbc6543d9b4d62e5']);
    expect(NAME_MARK_EN.fillRule).toBe('evenodd');
    expect(NAME_MARK_EN.viewBox).toBe('0 0 772 187');
    expect(NAME_MARK_EN.text).toBe('Formosa Republican Association');
  });
  it('holds path commands and numbers only', () => {
    for (const d of NAME_MARK_EN.paths) expect(d).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\- ]+$/);
  });
});

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const built = existsSync(dist);
const page = (p: string) => parseHTML(readFileSync(dist + p, 'utf8')).document;

/** The wordmark inside `el`: its picture is hidden from screen readers and its text is `text`. */
function expectMark(el: Element | null, text: string, where: string, data: typeof NAME_MARK | typeof NAME_MARK_EN = NAME_MARK) {
  const INK = `${data.ink.x} ${data.ink.y} ${data.ink.width} ${data.ink.height}`;
  expect(el, where).not.toBeNull();
  const mark = el!.querySelector('.name-mark');
  expect(mark, `${where}: no wordmark`).not.toBeNull();
  const svg = mark!.querySelector('svg')!;
  expect(svg.getAttribute('aria-hidden'), where).toBe('true');
  expect(svg.getAttribute('viewBox'), where).toBe(INK);
  // No stretch: the shown box has the proportions of the ink box.
  expect(Number(svg.getAttribute('width')) / Number(svg.getAttribute('height')), where)
    .toBeCloseTo(data.ink.width / data.ink.height, 5);
  expect(svg.querySelector('title, text, image, filter'), where).toBeNull();
  expect(mark!.querySelector('.sr-only')?.textContent, where).toBe(text);
  return svg;
}

describe.skipIf(!built)('the wordmark file', () => {
  it('/name-mark.svg holds the three outlines and no fill, style, id from the source, or script', () => {
    const svg = readFileSync(`${dist}name-mark.svg`, 'utf8');
    expect(svg.match(/<path /g)).toHaveLength(3);
    for (const d of NAME_MARK.paths) expect(svg).toContain(`d="${d}"`);
    expect(svg).toContain('<symbol id="n"');
    expect(svg).not.toMatch(/fill=|<style|class=|<script|<!--|xlink/);
  });
  it('/name-mark-en.svg holds the two outlines, even-odd, and no colour, style or script', () => {
    const svg = readFileSync(`${dist}name-mark-en.svg`, 'utf8');
    expect(svg.match(/<path /g)).toHaveLength(2);
    for (const d of NAME_MARK_EN.paths) expect(svg).toContain(`<path fill-rule="evenodd" d="${d}"/>`);
    expect(svg).toContain('<symbol id="n"');
    expect(svg).not.toMatch(/fill=|<style|class=|<script|<!--|xlink/);
  });
});

describe.skipIf(!built)('the header', () => {
  for (const locale of ['zh-tw', 'ja', 'en']) {
    for (const p of [`${locale}/index.html`, `${locale}/about/roster/index.html`]) {
      it(`${p}: the name beside the logo is the wordmark, and reads 福和會`, () => {
        const doc = page(p);
        const name = doc.querySelector('.site-header .brand .brand-name');
        const svg = expectMark(name, '福和會', p);
        expect(name!.getAttribute('lang')).toBe('zh-Hant');
        expect(svg.querySelector('use')?.getAttribute('href')).toMatch(/\/name-mark\.svg#n$/);
        // The link's name is still the text.
        expect(doc.querySelector('.site-header .brand')!.textContent!.replace(/\s+/g, '')).toBe('福和會FRATaiwan');
        // Blackletter cannot be read at the header's size, so it is not there.
        expect(doc.querySelector('.site-header .name-mark-en')).toBeNull();
      });
    }
  }
});

describe.skipIf(!built)('the home hero', () => {
  it.each([['zh-tw', '福和會'], ['ja', '福和会']])('%s: the h1 is the wordmark, drawn inline, and reads %s', (locale, text) => {
    const h1 = page(`${locale}/index.html`).querySelector('h1.home-name');
    const svg = expectMark(h1, text, locale);
    expect(svg.querySelectorAll('path')).toHaveLength(3);
    expect([...svg.querySelectorAll('path')].map((p) => p.getAttribute('d'))).toEqual([...NAME_MARK.paths]);
    expect(h1!.textContent!.trim()).toBe(text);
  });
  it('en: the h1 is the English wordmark, drawn inline, and reads Formosa Republican Association', () => {
    const h1 = page('en/index.html').querySelector('h1.home-name');
    const svg = expectMark(h1, 'Formosa Republican Association', 'en', NAME_MARK_EN);
    const paths = [...svg.querySelectorAll('path')];
    expect(paths.map((p) => p.getAttribute('d'))).toEqual([...NAME_MARK_EN.paths]);
    for (const p of paths) expect(p.getAttribute('fill-rule')).toBe('evenodd');
    expect(h1!.textContent!.trim()).toBe('Formosa Republican Association');
    expect(h1!.querySelector('.name-mark-zh')).toBeNull();
  });
  it.each(['zh-tw', 'ja'])('%s: no English wordmark on the page', (locale) => {
    expect(page(`${locale}/index.html`).querySelector('.name-mark-en')).toBeNull();
  });
});

describe.skipIf(!built)('where the wordmark is not used', () => {
  it('not in the menu, the breadcrumb, headings or body text of the roster page', () => {
    const doc = page('zh-tw/about/roster/index.html');
    for (const sel of ['.site-nav', '.site-menu', '.breadcrumb', 'main']) {
      for (const el of doc.querySelectorAll(sel)) expect(el.querySelector('.name-mark'), sel).toBeNull();
    }
  });
  it('the home page has it in the header, the h1 and the footer only', () => {
    const doc = page('zh-tw/index.html');
    const marks = [...doc.querySelectorAll('.name-mark')];
    for (const m of marks) expect(m.closest('.brand-name, h1.home-name, .footer-name'), 'a wordmark in another place').not.toBeNull();
  });
});

describe.skipIf(!built)('the footer', () => {
  it('zh-tw: 社團法人 as text, then the wordmark; together they read 社團法人福和會', () => {
    const name = page('zh-tw/index.html').querySelector('.site-footer .footer-name');
    expectMark(name, '福和會', 'zh-tw footer');
    expect(name!.textContent!.replace(/\s+/g, '')).toBe('社團法人福和會');
  });
  it('ja: the wordmark, and it reads 福和会', () => {
    const name = page('ja/index.html').querySelector('.site-footer .footer-name');
    expectMark(name, '福和会', 'ja footer');
    expect(name!.textContent!.replace(/\s+/g, '')).toBe('福和会');
  });
  it('en: the English wordmark, and it reads Formosa Republican Association', () => {
    const name = page('en/index.html').querySelector('.site-footer .footer-name');
    const svg = expectMark(name, 'Formosa Republican Association', 'en footer', NAME_MARK_EN);
    expect(svg.querySelector('use')?.getAttribute('href')).toMatch(/\/name-mark-en\.svg#n$/);
  });
});
