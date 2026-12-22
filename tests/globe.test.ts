// The globe on the home table (src/lib/globe.ts): an illustration, not a logo.
// The logo tests are in tests/brand.test.ts.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TAIWAN, ISLANDS, ISLAND_BOX, TROPIC_LAT, meridians, globeParts } from '../src/lib/globe';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const built = existsSync(`${dist}/zh-tw/index.html`);
const page = (p: string) => readFileSync(`${dist}${p}`, 'utf8');

/** The points of an "M x y L x y ... Z" path. */
const points = (d: string) =>
  [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [+m[1], +m[2]]);

describe('the Taiwan outline', () => {
  for (const key of ['fine'] as const) {
    const pts = points(TAIWAN[key]);
    it(`${key}: fills its 53 × 100 box, north up`, () => {
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      expect(Math.min(...xs)).toBeCloseTo(0, 0);
      expect(Math.max(...xs)).toBeCloseTo(TAIWAN.width, 0);
      expect(Math.min(...ys)).toBeCloseTo(0, 0);
      expect(Math.max(...ys)).toBeCloseTo(TAIWAN.height, 0);
    });
    it(`${key}: the northern tip is near the top and the southern tip (Eluanbi) near the bottom`, () => {
      const top = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
      const bottom = pts.reduce((a, b) => (b[1] > a[1] ? b : a));
      // Fuguijiao is on the north-east half; Eluanbi is right of the west coast.
      expect(top[0]).toBeGreaterThan(TAIWAN.width * 0.5);
      expect(bottom[0]).toBeGreaterThan(TAIWAN.width * 0.3);
      expect(bottom[0]).toBeLessThan(TAIWAN.width * 0.75);
    });
  }
});

/** A shape's points in longitude and latitude, from the island box. */
const lonLat = (d: string) =>
  points(d).map(([x, y]) => [
    ISLAND_BOX.lonW + x / (ISLAND_BOX.cosLat * ISLAND_BOX.scale),
    ISLAND_BOX.latN - y / ISLAND_BOX.scale,
  ]);
const within = (d: string, [w, e, s, n]: number[]) =>
  lonLat(d).every(([lon, lat]) => lon >= w && lon <= e && lat >= s && lat <= n);

// The picture draws only Taiwan, 澎湖, 綠島 and 蘭嶼. So 金門 (118.2–118.5°E),
// 馬祖 (119.9–120.5°E, 26–26.4°N), 烏坵 (119.45°E, 24.98°N), 東沙 (116.7°E)
// and 太平島 (114.4°E) must never be drawn. These
// boxes are tight enough that none of those fits in any of them.
const GROUPS: Record<string, number[]> = {
  taiwan: [119.95, 122.1, 21.85, 25.35],
  penghu: [119.3, 119.75, 23.15, 23.85],
  ludao: [121.43, 121.53, 22.6, 22.7],
  lanyu: [121.45, 121.63, 21.98, 22.1],
};
describe('the islands: only Taiwan, 澎湖, 綠島 and 蘭嶼', () => {
  it('the main island lies within Taiwan', () => {
    expect(within(TAIWAN.fine, GROUPS.taiwan)).toBe(true);
  });
  it('ISLANDS has only the three groups', () => expect(Object.keys(ISLANDS).sort()).toEqual(['lanyu', 'ludao', 'penghu']));
  it('every 澎湖 shape lies within 澎湖', () => {
    expect(ISLANDS.penghu.length).toBeGreaterThan(0);
    for (const d of ISLANDS.penghu) expect(within(d, GROUPS.penghu), d).toBe(true);
  });
  it('綠島 and 蘭嶼 lie where they should', () => {
    expect(within(ISLANDS.ludao, GROUPS.ludao)).toBe(true);
    expect(within(ISLANDS.lanyu, GROUPS.lanyu)).toBe(true);
  });
  it('the guard would catch 金門 and 馬祖', () => {
    const box = (lon: number, lat: number) =>
      `M${(lon - ISLAND_BOX.lonW) * ISLAND_BOX.cosLat * ISLAND_BOX.scale} ${(ISLAND_BOX.latN - lat) * ISLAND_BOX.scale}Z`;
    for (const [lon, lat] of [[118.35, 24.45], [119.95, 26.15], [119.45, 24.98]]) {
      expect(Object.values(GROUPS).some((g) => within(box(lon, lat), g))).toBe(false);
    }
  });
  it('the globe draws exactly these shapes', () => {
    const g = globeParts();
    expect(g.small).toEqual([...ISLANDS.penghu, ISLANDS.ludao, ISLANDS.lanyu]);
  });
});

describe('the lines', () => {
  it('five meridians, all inside the circle, and no parallels', () => {
    const lines = meridians(50, 50, 47, 30);
    expect(lines).toHaveLength(5);
    for (const d of lines) {
      for (const [x, y] of points(d)) expect(Math.hypot(x - 50, y - 50)).toBeLessThanOrEqual(47.01);
    }
  });
  it('the tropic crosses the island where 23.44°N really does', () => {
    const g = globeParts();
    const [, k] = g.islandTransform.match(/scale\(([\d.]+)\)/)!.map(Number);
    const [, , iy] = g.islandTransform.match(/translate\(([\d.]+) ([\d.]+)\)/)!.map(Number);
    const share = (TROPIC_LAT - ISLAND_BOX.latS) / (ISLAND_BOX.latN - ISLAND_BOX.latS);
    expect(share).toBeCloseTo(0.454, 2);
    // The point of the line nearest the centre meridian.
    const mid = points(g.tropic).reduce((a, b) => (Math.abs(b[0] - 50) < Math.abs(a[0] - 50) ? b : a));
    expect(mid[1]).toBeCloseTo(iy + k * (1 - share) * 100, 0);
  });
});

describe.skipIf(!built)('dist/: the globe table is a picture only', () => {
  for (const locale of ['zh-tw', 'ja', 'en']) {
    const html = built ? page(`/${locale}/index.html`) : '';
    const intro = html.slice(html.indexOf('class="home-intro'), html.indexOf('class="home-work'));
    const table = intro.slice(intro.indexOf('class="home-table"'));
    const art = table.slice(0, table.indexOf('</svg>'));

    it(`${locale}: the hero table top is the globe with Taiwan, 澎湖, 綠島 and 蘭嶼`, () => {
      expect(art).toContain('class="ht-grid"');
      expect(art).toContain('class="ht-tropic"');
      for (const d of [...ISLANDS.penghu, ISLANDS.ludao, ISLANDS.lanyu]) expect(art).toContain(d);
      expect(art).toContain(TAIWAN.fine.slice(0, 40));
    });
    it(`${locale}: it carries no letters and no logo, and it is hidden from screen readers`, () => {
      expect(table).toContain('aria-hidden="true"');
      expect(art).not.toMatch(/<text|<img|<image|FRA/);
    });
  }
});
