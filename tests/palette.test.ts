// The colours of 圓桌 (src/styles/tokens.css): three schemes, teal, warm and classic.
// All three have the organisation's standard teal as the primary colour.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');
/** The share of --sheet in the logo plate on the bands; the rest is --table-2. base.css uses the same number. */
const PLATE_MIX = 0.85;

/** The custom properties declared in the first block that matches `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const t = tokens(':root');
// The three schemes. Teal is the base block; the others are the blocks
// that `data-palette` on <html> selects. A colour token is any token whose
// value holds a colour (not a font, a width or a length).
const isColour = (v: string) => /#[0-9a-f]{3,8}\b|rgba?\(|^\d+, \d+, \d+$|^url\(/i.test(v);
/** Tokens that are set once and follow the scheme through --shade-rgb. */
const FOLLOWS = ['shadow-float', 'float-edge', 'photo-edge'];
const teal = Object.fromEntries(Object.entries(t).filter(([k, v]) => isColour(v) && !FOLLOWS.includes(k)));
const SCHEMES: Record<string, Record<string, string>> = {
  teal,
  warm: tokens(':root[data-palette="warm"]'),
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
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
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
const hueOf = (h: string) => hue(...hex(h));
/** Every colour written in a scheme's block, as [token, r, g, b]. */
const colours = (p: Record<string, string>) => Object.entries(p).filter(([k]) => k !== 'grain').flatMap(([k, v]) => [
  ...[...v.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => [k, ...[0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16))] as [string, number, number, number]),
  ...[...v.matchAll(/(\d+), (\d+), (\d+)/g)].map((m) => [k, +m[1], +m[2], +m[3]] as [string, number, number, number]),
]);
const isGrey = (r: number, g: number, b: number) => sat(r, g, b) < 0.04 || Math.max(r, g, b) - Math.min(r, g, b) < 6;

// The organisation's standard teal: the header of the earlier website
// (`darkcyan`, legacy/fra.css) and the teal of its slogan banner.
const BRAND_HEADER = '#008b8b';
const BRAND_BANNER = '#00a89c';
const BRAND_HUES = [hueOf(BRAND_BANNER), hueOf(BRAND_HEADER)]; // 176° and 180°
/** How far a hue is from the range between the two brand teals. */
const fromBrand = (h: string) => Math.max(0, BRAND_HUES[0] - hueOf(h), hueOf(h) - BRAND_HUES[1]);
/** The tokens that are the primary colour: bands, footer, table, button. */
const PRIMARY = ['table', 'table-2', 'table-edge', 'lacquer-guests-end', 'lacquer-footer-end', 'lacquer-band-end', 'lacquer-gap',
  'sv-top-0', 'sv-top-1', 'sv-top-2', 'sv-side-0', 'sv-side-1', 'sv-side-2', 'sv-lacquer-0', 'sv-lacquer-1', 'sv-lacquer-2', 'sv-lacquer-3'];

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
    it('the logo plate (sheet tinted 15% with the lit band) stands out from the band, 3:1', () => {
      const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
      const plate = '#' + [0, 1, 2].map((i) => Math.round(ch(p.sheet, i) * PLATE_MIX + ch(p['table-2'], i) * (1 - PLATE_MIX)).toString(16).padStart(2, '0')).join('');
      expect(contrast(plate, p.table)).toBeGreaterThanOrEqual(3);
      expect(contrast(plate, p['lacquer-footer-end'])).toBeGreaterThanOrEqual(3);
    });
    it('base.css mixes the plate in the same share', () => {
      expect(readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8')).toContain(`color-mix(in srgb, var(--sheet) ${PLATE_MIX * 100}%, var(--table-2))`);
    });
    it('the focus ring and the seats (--metal, --accent) are seen on paper and sheet, 3:1', () => {
      for (const c of ['metal', 'accent']) for (const bg of ['paper', 'sheet']) expect(contrast(p[c], p[bg]), `${c} on ${bg}`).toBeGreaterThanOrEqual(3);
    });
    it('the seat has two sets of tones, and its base is 3:1 on its ground: the light set on paper and linen, the dark-ground set on the bands', () => {
      for (const bg of ['paper', 'sheet', 'linen']) expect(contrast(p['sv-pewter-1'], p[bg]), `light-ground seat on ${bg}`).toBeGreaterThanOrEqual(3);
      for (const bg of ['table', 'table-2', 'lacquer-guests-end', 'lacquer-footer-end', 'lacquer-band-end']) expect(contrast(p['sv-pewter-dark-1'], p[bg]), `dark-ground seat on ${bg}`).toBeGreaterThanOrEqual(3);
    });
    it('the tropic line is seen on the table top where it runs (the back half), 3:1', () => expect(contrast(p['mark-tropic'], p['sv-top-0'])).toBeGreaterThanOrEqual(3));
    it('the inlay lines are seen on the band, 3:1', () => expect(contrast(p.inlay, p.table)).toBeGreaterThanOrEqual(3));
    it('the primary colour is the organisation\'s teal: every band and table colour is within 3° of it', () => {
      for (const k of PRIMARY) expect(fromBrand(p[k]), `--${k}: ${p[k]}`).toBeLessThanOrEqual(3);
    });
    it('the primary colour is a full teal, not a grey-green and not a near-black', () => {
      for (const k of ['table', 'table-2', 'lacquer-band-end', 'lacquer-footer-end']) {
        expect(sat(...hex(p[k])), k).toBeGreaterThanOrEqual(0.9);
        // Never a near-black: at least 45% of the luminance of the brand header teal.
        expect(lum(p[k]), k).toBeGreaterThanOrEqual(lum(BRAND_HEADER) * 0.45);
      }
    });
    it('the band is as near the brand teal as AA allows: white on the lit band is under 4.7:1', () => {
      expect(contrast('#ffffff', p['table-2'])).toBeLessThan(4.7);
    });
    it('the table top holds the two brand teals as they are', () => {
      expect(p['sv-top-0']).toBe(BRAND_HEADER);
      expect(p['sv-top-2']).toBe(BRAND_BANNER);
    });
  });
}

describe('the brand teal', () => {
  it('the earlier website\'s header is darkcyan (#008b8b)', () => {
    const legacy = readFileSync(fileURLToPath(new URL('../legacy/fra.css', import.meta.url)), 'utf8');
    expect(legacy).toMatch(/header\s*\{[^}]*background-color:\s*darkcyan/);
  });
  it('white text is under AA on both brand teals, so the bands use a deeper one', () => {
    expect(contrast('#ffffff', BRAND_HEADER)).toBeLessThan(4.5);
    expect(contrast('#ffffff', BRAND_BANNER)).toBeLessThan(4.5);
  });
});

describe('the three schemes together', () => {
  it('teal is the default: the base block has no attribute', () => {
    expect(css.match(/^:root \{$/m)).not.toBeNull();
    expect(css).not.toContain('data-palette="teal"');
    expect(css.match(/--table:/g)).toHaveLength(3);
  });
  it('the removed schemes are gone', () => {
    for (const old of ['green', 'blue', 'warm-green']) expect(css).not.toContain(`data-palette="${old}"`);
  });
  for (const name of ['warm', 'classic']) {
    it(`${name} sets every colour token that teal sets, and nothing else`, () => {
      expect(Object.keys(SCHEMES[name]).sort()).toEqual(Object.keys(teal).sort());
    });
    it(`${name} changes no font and no size`, () => {
      for (const k of Object.keys(SCHEMES[name])) expect(k).not.toMatch(/^(sans|serif|tw-|wrap|gutter|measure)/);
    });
  }
  it('the three differ in paper, ink, metal and links', () => {
    for (const k of ['paper', 'sheet', 'ink', 'metal', 'accent', 'sv-sphere-1']) expect(new Set(Object.values(SCHEMES).map((p) => p[k])).size, k).toBe(3);
  });
});

describe('teal', () => {
  it('links are a deeper teal', () => {
    expect(fromBrand(teal.accent)).toBeLessThanOrEqual(3);
    expect(lum(teal.accent)).toBeLessThan(lum(teal.table));
  });
  it('the paper is cool: not more red than blue', () => {
    for (const k of ['paper', 'sheet', 'linen', 'floor-1', 'floor-2', 'rule']) {
      const [r, , b] = hex(teal[k]);
      expect(b - r, k).toBeGreaterThanOrEqual(0);
    }
  });
  it('every colour is teal or a grey', () => {
    const list = colours(teal);
    expect(list.length).toBeGreaterThan(50);
    for (const [k, r, g, b] of list) {
      if (isGrey(r, g, b)) continue;
      const x = hue(r, g, b);
      expect(x >= 165 && x <= 190, `--${k}: ${r}, ${g}, ${b} (hue ${x})`).toBe(true);
    }
  });
});

// warm: the ivory paper and the brass of 橋樑, with the teal as the primary colour.
describe('warm', () => {
  const w = SCHEMES.warm;
  const BRASS = hueOf('#a9842f');
  it('links are a deep teal', () => expect(fromBrand(w.accent)).toBeLessThanOrEqual(3));
  it('the metal is brass, within 8°', () => {
    for (const k of ['metal', 'inlay', 'mark-grid', 'mark-tropic', 'sv-sphere-1', 'sv-pewter-1', 'sv-land-1']) expect(Math.abs(hueOf(w[k]) - BRASS), k).toBeLessThanOrEqual(8);
  });
  it('the paper is warm: more red than blue', () => {
    for (const k of ['paper', 'sheet', 'linen', 'floor-1', 'floor-2', 'rule']) {
      const [r, , b] = hex(w[k]);
      expect(r - b, k).toBeGreaterThanOrEqual(8);
    }
  });
  it('every colour is teal, brass, ivory or the navy ink', () => {
    for (const [k, r, g, b] of colours(w)) {
      if (isGrey(r, g, b)) continue;
      const x = hue(r, g, b);
      expect((x >= 30 && x <= 55) || (x >= 170 && x <= 185) || (x >= 215 && x <= 225), `--${k}: ${r}, ${g}, ${b} (hue ${x})`).toBe(true);
    }
  });
});

// classic: the colours of the first version of the site, with the teal as the primary colour.
describe('classic', () => {
  const c = SCHEMES.classic;
  it('keeps the first version\'s own colours', () => {
    expect(c.sheet).toBe('#faf9f6');
    expect(c.ink).toBe('#12161c');
    expect(c.accent).toBe('#8c2f24');
    expect(c.rule).toBe('#d8d4cb');
    expect(c['rule-hair']).toBe('#e6e2d9');
    expect(c['notice-border']).toBe('#c9b458');
    expect(c['sv-pewter-2']).toBe('#12161c');
  });
  it('brick red is AA as link text on paper, sheet and linen', () => {
    for (const bg of ['paper', 'sheet', 'linen']) expect(contrast(c.accent, c[bg]), bg).toBeGreaterThanOrEqual(4.5);
  });
  it('brick red is for links only: no band, table or metal colour is red', () => {
    for (const [k, v] of Object.entries(c)) {
      if (['accent', 'accent-soft', 'grain'].includes(k)) continue;
      for (const [, r, g, b] of colours({ [k]: v })) {
        if (isGrey(r, g, b)) continue;
        const x = hue(r, g, b);
        expect(x > 25 && x < 345, `--${k}: ${r}, ${g}, ${b} (hue ${x})`).toBe(true);
      }
    }
  });
  it('every colour is teal, gold, warm paper, the ink or brick red', () => {
    for (const [k, r, g, b] of colours(c)) {
      if (isGrey(r, g, b)) continue;
      const x = hue(r, g, b);
      const warmHue = x <= 62 || x >= 350;
      const inkFamily = x >= 205 && x <= 230 && sat(r, g, b) < 0.3;
      expect(warmHue || inkFamily || (x >= 170 && x <= 185), `--${k}: ${r}, ${g}, ${b} (hue ${x})`).toBe(true);
    }
  });
});

describe('the seats and the logo plate are flat', () => {
  const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].split('*/').pop()!.trim(), body: m[2] }));

  it('no seat has a ring or a drop shadow', () => {
    const seats = rules.filter((r) => r.body.includes('background: var(--seat)'));
    expect(seats.length).toBeGreaterThan(5);
    expect(seats.filter((r) => r.body.includes('box-shadow')).map((r) => r.sel)).toEqual([]);
  });

  it('the main menu marks the current section with a bar in the accent colour, not with a seat', () => {
    const wide = rules.find((r) => r.sel.endsWith('.site-nav a[aria-current="page"]::after'))!;
    expect(wide.body).toContain('height: 3px; background: var(--accent);');
    // The bar is inside the header, above its bottom edge, so it never touches what is under the header.
    expect(wide.body).toContain('bottom: 8px;');
    expect(wide.body).not.toContain('--seat');
    const phone = rules.find((r) => r.sel.endsWith('.site-menu > nav a[aria-current="page"]'))!;
    expect(phone.body).toContain('border-left-color: var(--accent)');
    expect(css).not.toContain('.site-menu > nav a[aria-current="page"]::before');
  });

  it('a dark container gives the seat its dark-ground tones, so no variant is chosen by hand', () => {
    const dark = rules.find((r) => r.body.includes('--sv-pewter-1: var(--sv-pewter-dark-1)'))!;
    for (const sel of ['.home-guests', '.site-footer', '.band-head']) expect(dark.sel.split(',').map((x) => x.trim())).toContain(sel);
    for (const i of [0, 1, 2]) expect(dark.body).toContain(`--sv-pewter-${i}: var(--sv-pewter-dark-${i})`);
    // --seat is worked out where it is declared, so the container declares it again with the same drawing.
    const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
    const seat = tokens.match(/--seat: ([^;]+);/)![1];
    expect(dark.body).toContain(`--seat: ${seat};`);
  });

  it('the logo plate has no shadow and no rim', () => {
    const plate = rules.find((r) => r.sel.endsWith('.logo-plate'))!;
    expect(plate.body).not.toContain('box-shadow');
  });
});
