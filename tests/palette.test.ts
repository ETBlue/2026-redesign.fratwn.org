// The colours of 圓桌 (src/styles/tokens.css): three schemes, green, blue and teal.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');

/** The custom properties declared in the first block that matches `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const t = tokens(':root');
// The three schemes. Green is the base block; blue and teal are the blocks
// that `data-palette` on <html> selects. A colour token is any token whose
// value holds a colour (not a font, a width or a length).
const isColour = (v: string) => /#[0-9a-f]{3,8}\b|rgba?\(|^\d+, \d+, \d+$|^url\(/i.test(v);
const green = Object.fromEntries(Object.entries(t).filter(([, v]) => isColour(v)));
const SCHEMES: Record<string, Record<string, string>> = {
  green,
  blue: tokens(':root[data-palette="blue"]'),
  teal: tokens(':root[data-palette="teal"]'),
};
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};


// [text, background, minimum]
const PAIRS: [string, string, number][] = [
  ['ink', 'paper', 7], ['ink-2', 'paper', 4.5], ['ink-2', 'linen', 4.5], ['accent', 'paper', 4.5],
  ['accent', 'sheet', 4.5], ['metal', 'paper', 4.5], ['metal', 'floor-2', 4.5],
  ['rim', 'table', 4.5], ['rim-2', 'table', 4.5], ['rim-2', 'lacquer-band-end', 4.5],
];

for (const [name, p] of Object.entries(SCHEMES)) {
  describe(`the ${name} scheme`, () => {
    for (const [fg, bg, min] of PAIRS) {
      it(`--${fg} on --${bg} is at least ${min}:1`, () => {
        expect(p[fg], fg).toMatch(/^#[0-9a-f]{6}$/i);
        expect(p[bg], bg).toMatch(/^#[0-9a-f]{6}$/i);
        expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(min);
      });
    }
    it('white text on the lacquer is AA', () => expect(contrast('#ffffff', p.table)).toBeGreaterThanOrEqual(4.5));
    it('white text on the lit lacquer is AA', () => expect(contrast('#ffffff', p['table-2'])).toBeGreaterThanOrEqual(4.5));
    it('the logo plate stands out from the lacquer', () => expect(contrast(p.sheet, p.table)).toBeGreaterThanOrEqual(7));
    it('the focus ring and the seats (--metal, --accent) are seen on paper and sheet, 3:1', () => {
      for (const c of ['metal', 'accent']) for (const bg of ['paper', 'sheet']) expect(contrast(p[c], p[bg]), `${c} on ${bg}`).toBeGreaterThanOrEqual(3);
    });
    it('the tropic line is seen on the table top, 3:1', () => expect(contrast(p['mark-tropic'], p['sv-top-0'])).toBeGreaterThanOrEqual(3));
  });
}

describe('the three schemes together', () => {
  it('green is the default: the base block has no attribute', () => {
    expect(css.match(/^:root \{$/m)).not.toBeNull();
    expect(css).not.toContain('data-palette="green"');
    expect(css.match(/--table:/g)).toHaveLength(3);
  });
  for (const name of ['blue', 'teal']) {
    it(`${name} sets every colour token that green sets, and nothing else`, () => {
      expect(Object.keys(SCHEMES[name]).sort()).toEqual(Object.keys(green).sort());
    });
    it(`${name} changes no font and no size`, () => {
      for (const k of Object.keys(SCHEMES[name])) expect(k).not.toMatch(/^(sans|serif|tw-|wrap|gutter|measure)/);
    });
  }
  it('the three lacquers are three different colours', () => {
    expect(new Set(Object.values(SCHEMES).map((p) => p.table)).size).toBe(3);
  });
});

// The palette is tuned to the registered logo. These are the colours sampled
// from src/images/logo/FRAlogo.png (see tokens.css).
describe('the palette and the logo', () => {
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const LOGO_ISLAND_DARK = '#1b532c';
  it('links use the dark green of the logo\'s island', () => expect(t.accent).toBe(LOGO_ISLAND_DARK));
  it('the pine lacquer has the hue of the logo\'s island, within 5°', () => {
    expect(Math.abs(hue(t.table) - hue(LOGO_ISLAND_DARK))).toBeLessThanOrEqual(5);
  });
});

// Where blue and teal come from, and that no colour of another scheme is left
// in them. Every colour in a block (hex or r, g, b) that is not a grey must
// have the scheme's hue.
describe('the hue of blue and teal', () => {
  const hue = (r: number, g: number, b: number) => {
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const sat = (r: number, g: number, b: number) => {
    const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255;
    return max === min ? 0 : (max - min) / (1 - Math.abs(max + min - 1));
  };
  /** Every colour written in a scheme's block, as [token, r, g, b]. */
  const colours = (p: Record<string, string>) => Object.entries(p).filter(([k]) => k !== 'grain').flatMap(([k, v]) => [
    ...[...v.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => [k, ...[0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16))] as [string, number, number, number]),
    ...[...v.matchAll(/(\d+), (\d+), (\d+)/g)].map((m) => [k, +m[1], +m[2], +m[3]] as [string, number, number, number]),
  ]);
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  // blue: the globe of the logo (sampled from FRAlogo.png). teal: the header
  // colour of the earlier website (`darkcyan` in legacy/fra.css).
  const SOURCE = { blue: hue(...hex('#1b6890')), teal: hue(...hex('#008b8b')) };
  it('the earlier website\'s header is darkcyan', () => {
    const legacy = readFileSync(fileURLToPath(new URL('../legacy/fra.css', import.meta.url)), 'utf8');
    expect(legacy).toMatch(/header\s*\{[^}]*background-color:\s*darkcyan/);
  });
  for (const [name, source] of Object.entries(SOURCE)) {
    it(`${name}: the lacquer and the links have the source hue, within 6°`, () => {
      for (const k of ['table', 'table-2', 'accent']) expect(Math.abs(hue(...hex(SCHEMES[name][k])) - source), k).toBeLessThanOrEqual(6);
    });
    it(`${name}: no colour of another scheme is left`, () => {
      const list = colours(SCHEMES[name]);
      expect(list.length).toBeGreaterThan(50);
      for (const [k, r, g, b] of list) {
        if (r === 255 && g === 255 && b === 255) continue;
        // A near-grey: its hue is only rounding noise.
        if (sat(r, g, b) < 0.04 || Math.max(r, g, b) - Math.min(r, g, b) < 6) continue;
        expect(Math.abs(hue(r, g, b) - source), `--${k}: ${r}, ${g}, ${b}`).toBeLessThanOrEqual(15);
      }
    });
  }
});
