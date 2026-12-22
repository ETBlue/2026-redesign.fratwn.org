// The colours of 圓桌 (src/styles/tokens.css).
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

describe('the palette', () => {
  for (const [fg, bg, min] of PAIRS) {
    it(`--${fg} on --${bg} is at least ${min}:1`, () => {
      expect(t[fg], fg).toMatch(/^#[0-9a-f]{6}$/i);
      expect(t[bg], bg).toMatch(/^#[0-9a-f]{6}$/i);
      expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
    });
  }
  it('white text on the lacquer is AA', () => expect(contrast('#ffffff', t.table)).toBeGreaterThanOrEqual(4.5));
  it('the logo plate stands out from the lacquer', () => expect(contrast(t.sheet, t.table)).toBeGreaterThanOrEqual(7));
  it('has one colour set: no second palette and no switch', () => {
    expect(css).not.toContain('data-palette');
    expect(css.match(/--table:/g)).toHaveLength(1);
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
