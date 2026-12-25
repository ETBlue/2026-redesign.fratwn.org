// The name as a wordmark (src/lib/brand.ts, NameMark.astro): 福和會 in 魏碑體,
// and the English name in blackletter on English pages.
// The page tests read dist/, so run `npm run build` first.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { NAME_MARK, NAME_MARK_EN, NAME_MARK_MARGIN, nameMarkBox, nameMarkFile } from '../src/lib/brand';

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

// The bounds of path data. Curves are sampled, so these are the bounds of the
// ink, not of the control points.
function pathBounds(d: string) {
  const tok = d.match(/[A-Za-z]|-?(?:\d*\.\d+|\d+)/g)!;
  let i = 0, cmd = '', prev = '', x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0;
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const pt = (a: number, c: number) => {
    b.minX = Math.min(b.minX, a); b.maxX = Math.max(b.maxX, a); b.minY = Math.min(b.minY, c); b.maxY = Math.max(b.maxY, c);
  };
  const num = () => Number(tok[i++]);
  const cubic = (p: number[]) => {
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const u = 1 - t;
      pt(u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
        u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]);
    }
  };
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    const c = cmd.toLowerCase();
    if (c === 'm') { x = ox + num(); y = oy + num(); sx = x; sy = y; pt(x, y); prev = cmd; cmd = rel ? 'l' : 'L'; continue; }
    else if (c === 'l') { x = ox + num(); y = oy + num(); pt(x, y); }
    else if (c === 'h') { x = ox + num(); pt(x, y); }
    else if (c === 'v') { y = oy + num(); pt(x, y); }
    else if (c === 'c' || c === 's') {
      const smooth = /[cs]/i.test(prev);
      const c1 = c === 'c' ? [ox + num(), oy + num()] : smooth ? [2 * x - px, 2 * y - py] : [x, y];
      const rest = [ox + num(), oy + num(), ox + num(), oy + num()];
      cubic([x, y, ...c1, ...rest]);
      [px, py, x, y] = rest;
    } else if (c === 'z') { x = sx; y = sy; }
    else throw new Error(`path command ${cmd}`);
    prev = cmd;
  }
  return b;
}

// The header's name was cut off in Firefox and Safari. These guard the fix.
describe('nothing clips the wordmark', () => {
  it.each([['zh', NAME_MARK], ['en', NAME_MARK_EN]] as const)('%s: every outline lies inside the shown box, with a margin, and inside the view box', (kind, data) => {
    const box = nameMarkBox(kind);
    const [, , vw, vh] = data.viewBox.split(' ').map(Number);
    expect(NAME_MARK_MARGIN).toBeGreaterThanOrEqual(1);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vw);
    expect(box.y + box.height).toBeLessThanOrEqual(vh);
    for (const d of data.paths) {
      const b = pathBounds(d);
      expect(b.minX).toBeGreaterThanOrEqual(box.x + 1);
      expect(b.minY).toBeGreaterThanOrEqual(box.y + 1);
      expect(b.maxX).toBeLessThanOrEqual(box.x + box.width - 1);
      expect(b.maxY).toBeLessThanOrEqual(box.y + box.height - 1);
    }
  });
  it.each(['zh', 'en'] as const)('%s: the cached file holds a plain group, not a <symbol> (a symbol makes a viewport that clips)', (kind) => {
    const file = nameMarkFile(kind);
    expect(file).toContain('<g id="n">');
    expect(file).not.toMatch(/<symbol|<clipPath|overflow/);
  });
  it('the CSS sets both sides from the drawing\'s ratio, and the wordmark cannot shrink', () => {
    const css = readFileSync(fileURLToPath(new URL('../src/styles/base.css', import.meta.url)), 'utf8');
    const rule = css.match(/\.name-mark-art \{([^}]*)\}/)?.[1] ?? '';
    const zh = nameMarkBox('zh'), en = nameMarkBox('en');
    expect(rule).toContain(`aspect-ratio: ${zh.width} / ${zh.height}`);
    expect(rule).toContain(`--nm-w: ${zh.width}; --nm-r: ${zh.height}`);
    expect(rule).toMatch(/height: var\(--nm-h\); width: calc\(var\(--nm-h\) \* var\(--nm-w\) \/ var\(--nm-r\)\)/);
    expect(rule).toContain('flex: none');
    expect(rule).toContain('overflow: visible');
    expect(rule).toContain('max-width: none');
    expect(css).toContain(`.name-mark-en .name-mark-art { --nm-w: ${en.width}; --nm-r: ${en.height}; aspect-ratio: ${en.width} / ${en.height}; }`);
    expect(css.match(/\.name-mark \{([^}]*)\}/)?.[1]).toContain('flex: none');
  });
});

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const built = existsSync(dist);
const page = (p: string) => parseHTML(readFileSync(dist + p, 'utf8')).document;

/** The wordmark inside `el`: its picture is hidden from screen readers and its text is `text`. */
function expectMark(el: Element | null, text: string, where: string, data: typeof NAME_MARK | typeof NAME_MARK_EN = NAME_MARK) {
  const box = nameMarkBox(data === NAME_MARK ? 'zh' : 'en');
  const INK = `${box.x} ${box.y} ${box.width} ${box.height}`;
  expect(el, where).not.toBeNull();
  const mark = el!.querySelector('.name-mark');
  expect(mark, `${where}: no wordmark`).not.toBeNull();
  const svg = mark!.querySelector('svg')!;
  expect(svg.getAttribute('aria-hidden'), where).toBe('true');
  expect(svg.getAttribute('viewBox'), where).toBe(INK);
  // No stretch: the shown box has the proportions of the ink box.
  expect(Number(svg.getAttribute('width')) / Number(svg.getAttribute('height')), where)
    .toBeCloseTo(box.width / box.height, 5);
  expect(svg.querySelector('title, text, image, filter'), where).toBeNull();
  expect(mark!.querySelector('.sr-only')?.textContent, where).toBe(text);
  return svg;
}

describe.skipIf(!built)('the wordmark file', () => {
  it('/name-mark.svg holds the three outlines and no fill, style, id from the source, or script', () => {
    const svg = readFileSync(`${dist}name-mark.svg`, 'utf8');
    expect(svg.match(/<path /g)).toHaveLength(3);
    for (const d of NAME_MARK.paths) expect(svg).toContain(`d="${d}"`);
    expect(svg).toContain('<g id="n"');
    expect(svg).not.toContain('<symbol');
    expect(svg).not.toMatch(/fill=|<style|class=|<script|<!--|xlink/);
  });
  it('/name-mark-en.svg holds the two outlines, even-odd, and no colour, style or script', () => {
    const svg = readFileSync(`${dist}name-mark-en.svg`, 'utf8');
    expect(svg.match(/<path /g)).toHaveLength(2);
    for (const d of NAME_MARK_EN.paths) expect(svg).toContain(`<path fill-rule="evenodd" d="${d}"/>`);
    expect(svg).toContain('<g id="n"');
    expect(svg).not.toContain('<symbol');
    expect(svg).not.toMatch(/fill=|<style|class=|<script|<!--|xlink/);
  });
});

describe.skipIf(!built)('the header', () => {
  for (const locale of ['zh-tw', 'ja']) {
    for (const p of [`${locale}/index.html`, `${locale}/about/roster/index.html`]) {
      it(`${p}: the name beside the logo is the wordmark, and reads 福和會`, () => {
        const doc = page(p);
        const name = doc.querySelector('.site-header .brand .brand-name');
        const svg = expectMark(name, '福和會', p);
        expect(name!.getAttribute('lang')).toBe('zh-Hant');
        expect(svg.querySelector('use')?.getAttribute('href')).toMatch(/\/name-mark\.svg#n$/);
        // The link's name is still the text.
        expect(doc.querySelector('.site-header .brand')!.textContent!.replace(/\s+/g, '')).toBe('福和會FRATaiwan');
        // The English mark is for English pages only.
        expect(doc.querySelector('.site-header .name-mark-en')).toBeNull();
      });
    }
  }

  for (const p of ['en/index.html', 'en/about/roster/index.html']) {
    it(`${p}: the name beside the logo is the English wordmark, alone, from the cached file`, () => {
      const doc = page(p);
      const brand = doc.querySelector('.site-header .brand')!;
      const name = brand.querySelector('.brand-name.brand-name-en');
      const svg = expectMark(name, NAME_MARK_EN.text, p, NAME_MARK_EN);
      expect(name!.querySelector('.name-mark-en')).not.toBeNull();
      // Not drawn inline: the page points to the cached file.
      expect(svg.querySelector('path')).toBeNull();
      expect(svg.querySelector('use')?.getAttribute('href')).toMatch(new RegExp(`/${NAME_MARK_EN.file.replace('.', '\\.')}#n$`));
      // One name in the lockup: no 福和會 mark and no line under the name.
      expect(brand.querySelectorAll('.name-mark')).toHaveLength(1);
      expect(brand.querySelector('.name-mark-zh')).toBeNull();
      expect(brand.querySelector('.brand-sub')).toBeNull();
      // The link's name is the English name.
      expect(brand.textContent!.replace(/\s+/g, ' ').trim()).toBe(NAME_MARK_EN.text);
    });
  }

  it('the English mark is as tall as the logo, smaller on a phone, and the header is not taller', () => {
    const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
    expect(css).toMatch(/^\.brand-name-en \.name-mark-art \{ --nm-h: 40px; \}/m);
    expect(css).toMatch(/@media \(max-width: 479px\) \{ \.brand-name-en \.name-mark-art \{ --nm-h: clamp\(16px, calc\(\(100vw - 256px\) \/ 4\.25\), 28px\); \} \}/);
    expect(css).toMatch(/^\.site-header-inner \{[^}]*min-height: 68px;/m);
  });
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
