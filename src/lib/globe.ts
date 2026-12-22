// src/lib/globe.ts
//
// The globe on the home table top (HomeTable.astro): a globe seen from
// straight above Taiwan, with meridians, the Tropic of Cancer, and Taiwan,
// 澎湖, 綠島 and 蘭嶼 at the centre. See docs/design/roundtable.md.
//
// This is an illustration only. It is not the logo of 福和會, it never stands
// in a logo's place, and it never carries the letters FRA. The logo is the
// registered mark, src/images/logo/FRAlogo.png, used unchanged (src/lib/brand.ts).

/**
 * Taiwan's main island, from Natural Earth 1:10m (public domain, via
 * world-atlas 2.0.2, countries-10m.json). Projected equirectangular, true to
 * scale at 23.6°N, and simplified (Douglas-Peucker). Box: 53 wide, 100 high,
 * north up: x = (lon - ISLAND_BOX.lonW) * cos(23.6°) * ISLAND_BOX.scale,
 * y = (ISLAND_BOX.latN - lat) * ISLAND_BOX.scale.
 */
export const TAIWAN = {
  width: 53,
  height: 100,
  /** 110 points. */
  fine: 'M50.2 10.0L48.0 12.8L47.5 15.0L47.8 19.0L49.5 20.4L48.5 20.6L48.9 21.8L48.1 23.0L48.5 23.8L46.8 25.3L46.2 28.2L46.6 28.9L43.6 32.4L42.1 35.8L42.7 37.6L39.8 48.1L38.2 57.5L36.8 60.1L36.5 63.3L35.1 65.2L33.7 68.8L30.8 72.2L30.5 74.1L26.4 77.7L24.3 81.6L23.6 84.6L22.4 87.0L22.4 95.6L21.3 97.6L21.4 100.0L19.4 98.4L18.5 98.2L18.5 98.9L17.9 99.1L17.1 96.8L17.5 93.9L15.4 88.5L14.0 86.1L12.6 85.2L12.5 84.6L9.5 82.8L8.9 82.9L6.3 80.0L7.6 81.6L7.5 80.9L5.3 78.2L5.5 76.8L4.0 73.7L4.1 72.3L2.4 68.2L3.1 66.7L2.4 66.6L1.7 67.4L1.5 66.2L0.1 66.4L0.2 65.4L1.3 64.8L0.2 64.4L1.0 64.2L0.3 62.8L1.0 62.3L0.7 61.5L2.0 58.9L1.6 58.7L1.8 58.2L2.6 58.1L1.9 57.5L2.1 57.0L3.0 56.9L2.1 54.3L2.8 53.1L2.0 53.1L2.0 52.2L2.4 51.7L2.4 48.8L3.7 44.7L6.5 40.6L7.8 37.4L9.8 35.2L10.0 33.5L11.9 31.3L14.0 26.1L16.2 23.8L17.5 20.4L19.7 18.4L21.0 18.4L20.9 17.8L23.2 13.9L23.0 13.3L23.7 11.9L27.3 7.0L31.4 5.2L34.6 4.6L35.9 3.8L36.9 3.9L37.4 4.6L37.4 3.9L36.4 3.1L37.5 1.3L39.2 0.2L41.5 0.1L43.3 2.6L44.2 2.5L44.0 3.2L44.8 3.8L50.2 5.3L50.0 6.5L50.6 7.8L51.9 7.8L53.0 8.4Z',
} as const;

/** The island box: the projection that TAIWAN and ISLANDS share. */
export const ISLAND_BOX = {
  lonW: 120.0522,
  latN: 25.287,
  latS: 21.90478,
  /** Box units per degree of latitude. */
  scale: 100 / (25.287 - 21.90478),
  /** Longitude is shortened by cos(23.6°). */
  cosLat: Math.cos((23.6 * Math.PI) / 180),
} as const;

/**
 * The smaller islands that belong with Taiwan, from the same data, in the same
 * box, so they sit at their true place and size next to the main island.
 *
 * Only these groups are drawn: 澎湖 (Penghu), 綠島 and 蘭嶼. No other island
 * group is drawn.
 * tests/globe.test.ts checks every shape's place in longitude and latitude.
 */
export const ISLANDS = {
  /** The three largest islands of 澎湖, west of the main island. */
  penghu: [
    'M-10.9 49.8L-10.4 50.7L-10.4 51.4L-11.1 51L-12 51.3L-12.3 52L-13.3 52.3L-14.2 51.7L-14.1 51.4L-13.4 51.8L-12.6 51.4L-13.4 50.8L-13.6 51L-13.6 50.2L-11.9 49.6L-12.1 50.2L-11.1 50.1Z',
    'M-15.6 49.8L-14.9 48.4L-14.5 48.8L-15.2 50.2L-15.1 50.6L-16.5 51L-16.3 50.6L-15.6 50.5Z',
    'M-13 49.1L-13.8 48L-13.2 47.5L-12.4 48.3L-12.5 48.9Z',
  ],
  ludao: 'M38.1 77.7L38 77.2L39.2 77.2L39.1 78.4L38.4 78.2Z',
  lanyu: 'M41 95.9L41.6 96.5L41.6 96.8L41.1 97L40.3 96.7L39.2 95.8L39.3 95.2L39 94.8L41.1 94.8Z',
} as const;

/** The Tropic of Cancer, 23°26′N. It crosses Taiwan near 嘉義. */
export const TROPIC_LAT = 23.44;

/** The centre of the globe's view: Taiwan, 121°E 23.7°N. */
const LON0 = 121;
const LAT0 = 23.7;
const rad = (d: number) => (d * Math.PI) / 180;

/** Orthographic projection onto a circle of radius r at (cx, cy), seen from above Taiwan. */
function projector(cx: number, cy: number, r: number) {
  const s0 = Math.sin(rad(LAT0));
  const c0 = Math.cos(rad(LAT0));
  return (lon: number, lat: number) => {
    const phi = rad(lat);
    const dl = rad(lon - LON0);
    return {
      x: cx + r * Math.cos(phi) * Math.sin(dl),
      y: cy - r * (c0 * Math.sin(phi) - s0 * Math.cos(phi) * Math.cos(dl)),
      visible: s0 * Math.sin(phi) + c0 * Math.cos(phi) * Math.cos(dl) > 0.0001,
    };
  };
}
const pathOf = (pts: { x: number; y: number; visible: boolean }[]) => {
  let d = '';
  let pen = false;
  for (const p of pts) {
    if (!p.visible) { pen = false; continue; }
    d += `${pen ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
    pen = true;
  }
  return d;
};

/**
 * The meridians of a globe seen from straight above Taiwan, as SVG path
 * data, for a circle of radius `r` centred on (`cx`, `cy`): the five nearest
 * the centre, every `step` degrees, stopping at 62° so they do not crowd
 * near the north pole.
 *
 * There are no parallels on purpose. Taiwan is drawn far larger than the
 * globe's scale, so a true parallel would cross the island in the wrong
 * place. The one cross line is the Tropic of Cancer, placed on the island's
 * own scale (see globeParts).
 */
export function meridians(cx: number, cy: number, r: number, step = 30): string[] {
  const project = projector(cx, cy, r);
  const out: string[] = [];
  for (let lon = LON0 - 2 * step; lon <= LON0 + 2 * step; lon += step) {
    const pts = [];
    for (let lat = -62; lat <= 62; lat += 2) pts.push(project(lon, lat));
    const d = pathOf(pts);
    if (d) out.push(d);
  }
  return out;
}

export interface GlobeParts {
  meridians: string[];
  /** The Tropic of Cancer. */
  tropic: string;
  /** The transform that puts the island box on the globe. */
  islandTransform: string;
  /** The main island. */
  main: string;
  /** 澎湖, 綠島 and 蘭嶼. */
  small: string[];
}

/**
 * The shapes of the globe in a 100 × 100 box (globe radius 47 at 50, 50):
 * meridians, the Tropic of Cancer, the main island, 澎湖, 綠島 and 蘭嶼.
 *
 * The tropic: the main island is drawn about 25 times larger than the
 * globe's scale, so the line is placed by the island's own latitude scale,
 * where 23.44°N really crosses it (45% of the way up from the south tip).
 * Its shape is the true parallel's shape near the view's centre: almost
 * straight, with a very slight curve.
 */
export function globeParts(): GlobeParts {
  const k = 0.6;
  const ix = 50 - (TAIWAN.width * k) / 2 + 1.5;
  const iy = 50 - (TAIWAN.height * k) / 2 + 1;
  const islandTransform = `translate(${ix.toFixed(2)} ${iy.toFixed(2)}) scale(${k})`;

  const y = iy + k * (ISLAND_BOX.latN - TROPIC_LAT) * ISLAND_BOX.scale;
  const project = projector(50, 50, 47);
  const pts = [];
  for (let lon = LON0 - 89; lon <= LON0 + 89; lon += 2) pts.push(project(lon, TROPIC_LAT));
  const mid = project(LON0, TROPIC_LAT).y;
  const tropic = pathOf(pts.map((p) => ({ ...p, y: p.y - mid + y })));
  return {
    meridians: meridians(50, 50, 47, 30),
    tropic,
    islandTransform,
    main: TAIWAN.fine,
    small: [...ISLANDS.penghu, ISLANDS.ludao, ISLANDS.lanyu],
  };
}
