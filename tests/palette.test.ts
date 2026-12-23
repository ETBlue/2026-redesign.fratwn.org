// The colours of 圓桌 (src/styles/tokens.css): six schemes, green, blue, teal, warm, warm-green and classic.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');
/** The share of --sheet in the logo plate on dark bands; the rest is --table-2. base.css uses the same number. */
const PLATE_MIX = 0.6;

/** The custom properties declared in the first block that matches `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const t = tokens(':root');
// The six schemes. Green is the base block; the others are the blocks
// that `data-palette` on <html> selects. A colour token is any token whose
// value holds a colour (not a font, a width or a length).
const isColour = (v: string) => /#[0-9a-f]{3,8}\b|rgba?\(|^\d+, \d+, \d+$|^url\(/i.test(v);
const green = Object.fromEntries(Object.entries(t).filter(([, v]) => isColour(v)));
const SCHEMES: Record<string, Record<string, string>> = {
  green,
  blue: tokens(':root[data-palette="blue"]'),
  teal: tokens(':root[data-palette="teal"]'),
  warm: tokens(':root[data-palette="warm"]'),
  'warm-green': tokens(':root[data-palette="warm-green"]'),
  classic: tokens(':root[data-palette="classic"]'),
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
    it('the logo plate (sheet tinted 40% with the lit lacquer) still stands out from the lacquer, 4.5:1', () => {
      const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
      const plate = '#' + [0, 1, 2].map((i) => Math.round(ch(p.sheet, i) * PLATE_MIX + ch(p['table-2'], i) * (1 - PLATE_MIX)).toString(16).padStart(2, '0')).join('');
      expect(contrast(plate, p.table)).toBeGreaterThanOrEqual(4.5);
    });
    it('base.css mixes the plate in the same share', () => {
      expect(readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8')).toContain(`color-mix(in srgb, var(--sheet) ${PLATE_MIX * 100}%, var(--table-2))`);
    });
    it('the focus ring and the seats (--metal, --accent) are seen on paper and sheet, 3:1', () => {
      for (const c of ['metal', 'accent']) for (const bg of ['paper', 'sheet']) expect(contrast(p[c], p[bg]), `${c} on ${bg}`).toBeGreaterThanOrEqual(3);
    });
    it('the tropic line is seen on the table top, 3:1', () => expect(contrast(p['mark-tropic'], p['sv-top-0'])).toBeGreaterThanOrEqual(3));
  });
}

describe('the six schemes together', () => {
  it('green is the default: the base block has no attribute', () => {
    expect(css.match(/^:root \{$/m)).not.toBeNull();
    expect(css).not.toContain('data-palette="green"');
    expect(css.match(/--table:/g)).toHaveLength(6);
  });
  for (const name of ['blue', 'teal', 'warm', 'warm-green', 'classic']) {
    it(`${name} sets every colour token that green sets, and nothing else`, () => {
      expect(Object.keys(SCHEMES[name]).sort()).toEqual(Object.keys(green).sort());
    });
    it(`${name} changes no font and no size`, () => {
      for (const k of Object.keys(SCHEMES[name])) expect(k).not.toMatch(/^(sans|serif|tw-|wrap|gutter|measure)/);
    });
  }
  it('the six lacquers are six different colours', () => {
    expect(new Set(Object.values(SCHEMES).map((p) => p.table)).size).toBe(6);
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
  // warm blends two sources, so it has three hues, each in its own role:
  // navy for the lacquer, blue for links, brass for the metal, ivory for paper.
  describe('warm', () => {
    const w = SCHEMES.warm;
    const h = (k: string) => hue(...hex(w[k]));
    const BRIDGE_NAVY = hue(...hex('#16233b'));
    const LOGO_NAVY = hue(...hex('#032d46'));
    const BRASS = hue(...hex('#a9842f'));
    it('the lacquer lies between the navy of 橋樑 and the navy of the globe', () => {
      for (const k of ['table', 'table-2', 'sv-top-1', 'sv-lacquer-2']) {
        expect(h(k), k).toBeGreaterThanOrEqual(LOGO_NAVY - 2);
        expect(h(k), k).toBeLessThanOrEqual(BRIDGE_NAVY + 2);
      }
    });
    it('links have the hue of the globe, within 6°', () => expect(Math.abs(h('accent') - SOURCE.blue)).toBeLessThanOrEqual(6));
    it('the metal is brass, within 8°', () => {
      for (const k of ['metal', 'inlay', 'mark-grid', 'mark-tropic', 'sv-sphere-1', 'sv-pewter-1', 'sv-land-1']) expect(Math.abs(h(k) - BRASS), k).toBeLessThanOrEqual(8);
    });
    it('the paper is warm: more red than blue', () => {
      for (const k of ['paper', 'sheet', 'linen', 'floor-1', 'floor-2', 'rule']) {
        const [r, , b] = hex(w[k]);
        expect(r - b, k).toBeGreaterThanOrEqual(8);
      }
    });
    it('brass light on the lacquer is AA (thin lines and the tropic)', () => {
      for (const k of ['inlay', 'mark-tropic']) expect(contrast(w[k], w.table), k).toBeGreaterThanOrEqual(4.5);
    });
    it('no green or teal is left', () => {
      for (const [k, r, g, b] of colours(w)) {
        if (sat(r, g, b) < 0.04 || Math.max(r, g, b) - Math.min(r, g, b) < 6) continue;
        const x = hue(r, g, b);
        expect((x >= 30 && x <= 55) || (x >= 195 && x <= 225), `--${k}: ${r}, ${g}, ${b} (hue ${x})`).toBe(true);
      }
    });
  });
  // warm-green: warm's paper and brass, with the green of the logo's island
  // as the primary colour.
  describe('warm-green', () => {
    const w = SCHEMES['warm-green'];
    const h = (k: string) => hue(...hex(w[k]));
    const ISLAND = hue(...hex('#347138'));
    const ISLAND_DARK = hue(...hex('#1b532c'));
    const BRASS = hue(...hex('#a9842f'));
    it('the lacquer has a hue between the island\'s two greens', () => {
      for (const k of ['table', 'table-2', 'sv-top-1', 'sv-lacquer-2']) {
        expect(h(k), k).toBeGreaterThanOrEqual(ISLAND - 2);
        expect(h(k), k).toBeLessThanOrEqual(ISLAND_DARK + 2);
      }
    });
    it('the lacquer is warmer and richer than the green scheme\'s', () => {
      expect(h('table')).toBeLessThanOrEqual(hue(...hex(SCHEMES.green.table)) - 8);
      expect(sat(...hex(w.table))).toBeGreaterThan(sat(...hex(SCHEMES.green.table)) - 0.1);
      expect(w.table).not.toBe(SCHEMES.green.table);
    });
    it('links are the dark green of the logo\'s island', () => expect(w.accent).toBe('#1b532c'));
    it('the paper and the brass are those of warm', () => {
      for (const k of ['paper', 'sheet', 'linen', 'metal', 'mark-tropic', 'sv-sphere-1']) expect(w[k], k).toBe(SCHEMES.warm[k]);
      expect(Math.abs(h('inlay') - BRASS)).toBeLessThanOrEqual(8);
    });
    it('brass light on the lacquer is AA', () => {
      for (const k of ['inlay', 'mark-tropic']) expect(contrast(w[k], w.table), k).toBeGreaterThanOrEqual(4.5);
    });
    it('no blue or teal is left', () => {
      for (const [k, r, g, b] of colours(w)) {
        if (sat(r, g, b) < 0.04 || Math.max(r, g, b) - Math.min(r, g, b) < 6) continue;
        const x = hue(r, g, b);
        expect((x >= 30 && x <= 60) || (x >= 85 && x <= 142), `--${k}: ${r}, ${g}, ${b} (hue ${x})`).toBe(true);
      }
    });
  });

  // classic: the colours of the first version of the site.
  describe('classic', () => {
    const c = SCHEMES.classic;
    it('keeps the first version\'s own colours', () => {
      expect(c.sheet).toBe('#faf9f6');
      expect(c.ink).toBe('#12161c');
      expect(c.accent).toBe('#8c2f24');
      expect(c.rule).toBe('#d8d4cb');
      expect(c['rule-hair']).toBe('#e6e2d9');
      expect(c['notice-border']).toBe('#c9b458');
      expect(c.inlay).toBe('#c9b458');
    });
    it('the dark band is the ink, lifted: nearly neutral, never red', () => {
      for (const k of ['table', 'table-2', 'table-edge', 'lacquer-band-end', 'lacquer-footer-end', 'sv-top-1', 'sv-lacquer-2']) {
        expect(sat(...hex(c[k])), k).toBeLessThan(0.3);
        expect(Math.abs(hue(...hex(c[k])) - hue(...hex('#12161c'))), k).toBeLessThanOrEqual(12);
      }
    });
    it('brick red is AA as link text on paper, sheet and linen', () => {
      for (const bg of ['paper', 'sheet', 'linen']) expect(contrast(c.accent, c[bg]), bg).toBeGreaterThanOrEqual(4.5);
    });
    it('gold on the dark band is AA', () => {
      for (const k of ['inlay', 'mark-tropic']) expect(contrast(c[k], c.table), k).toBeGreaterThanOrEqual(4.5);
    });
    it('no green, teal or strong blue is left', () => {
      for (const [k, r, g, b] of colours(c)) {
        if (sat(r, g, b) < 0.04 || Math.max(r, g, b) - Math.min(r, g, b) < 6) continue;
        const x = hue(r, g, b);
        const warmHue = x <= 62 || x >= 350;
        const inkFamily = x >= 205 && x <= 230 && sat(r, g, b) < 0.3;
        expect(warmHue || inkFamily, `--${k}: ${r}, ${g}, ${b} (hue ${x})`).toBe(true);
      }
    });
  });
});
