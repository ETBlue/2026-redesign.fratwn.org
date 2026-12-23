// src/lib/round-table.ts
//
// The geometry and anchors of the round table (src/components/RoundTable.astro).

/**
 * The angle of each of `n` seats, in degrees, the way CSS and SVG measure them:
 * 0 is three o'clock and angles grow clockwise. The first seat is at twelve
 * o'clock (-90), so the roster's first name sits at the head of the table, and
 * the rest follow clockwise, evenly spaced.
 */
export function seatAngles(n: number): number[] {
  if (!Number.isInteger(n) || n < 0) throw new Error(`seatAngles: n must be a whole number, got ${n}`);
  return Array.from({ length: n }, (_, i) => +(-90 + (i * 360) / n).toFixed(4));
}

/**
 * The seats of the home table, as angles (0° is the right side, 90° the
 * front). There are six, one for each of the six value points, and they stand
 * evenly around the table, 60° apart. In the order of the points: the left
 * side from back to front, then the right side from back to front.
 */
export const HOME_CARD_SEATS = [240, 180, 120, 300, 0, 60] as const;

/**
 * The geometry of the home table picture, in the units of its 800 × 520 box.
 * The table top is an ellipse centred on (CX, CY). Its side wall drops EDGE
 * below the top, so the table stands on the floor on an ellipse of the same
 * size centred on (CX, CY + EDGE). The ring of seats lies on the floor too:
 * it is centred on that bottom ellipse (RING_CY = CY + EDGE) and has the
 * same proportions, so the two are concentric.
 */
export const HOME_TABLE = (() => {
  const CX = 400, CY = 238, RX = 262, RY = 184, EDGE = 14, RING_RX = 326;
  return { CX, CY, RX, RY, EDGE, RING_RX, RING_RY: RING_RX * (RY / RX), RING_CY: CY + EDGE } as const;
})();

/**
 * The one light of the table picture. It stands high, to the left and behind
 * the viewer's left shoulder, so every shadow falls to the right and a
 * little towards the viewer. A point that is `h` above the floor has its
 * shadow `h × dx` to the right and `h × dy` lower in the picture. The
 * table's floor shadow, the seats' shadows and the number badges' shadows
 * all come from these two numbers; so do the highlight at the top left of
 * each seat and the darker right end of the table's wall.
 *
 * `soft` is the blur of a shadow for each unit of the height it falls from.
 */
export const HOME_LIGHT = { dx: 0.5, dy: 0.45, soft: 0.5 } as const;

/** The id of a person's card on the roster page, which a seat links to. */
export function personAnchor(id: string): string {
  return `person-${id}`;
}

/**
 * The small visible label under the name of a person who has died. Their
 * seat is drawn hollow, and the hollow circle means this and nothing else
 * anywhere on the site.
 */
export const LATE_LABEL = {
  'zh-tw': '已故',
  ja: '故人',
  en: 'In memory',
} as const;

/**
 * Seats drawn around the table in the home hero: one for each value point.
 * Fixed on purpose: the hero is a picture, not the member list, so it must
 * not change with the roster.
 */
/** "22 seats": the count in the centre of the roster's table. */
export const SEAT_COUNT: Record<'zh-tw' | 'ja' | 'en', (n: number) => string> = {
  'zh-tw': (n) => `${n} 個座位`,
  ja: (n) => `${n} 席`,
  en: (n) => `${n} seats`,
};

export const HOME_SEATS = HOME_CARD_SEATS.length;

/**
 * The `lang` a person's name needs on a page in `locale`. A name written only
 * in Han characters is a TW Mandarin name, even in a ja file (呉進生, 何美鄉),
 * so on a ja or en page it gets zh-Hant and the TW font. A zh-tw page is
 * already zh-Hant, so it needs no attribute there. A Latin or kana name keeps
 * the page's language.
 */
export function nameLang(name: string, locale: 'zh-tw' | 'ja' | 'en'): string | undefined {
  if (locale === 'zh-tw') return undefined;
  return /^[\p{Script=Han}\s·・]+$/u.test(name.trim()) ? 'zh-Hant' : undefined;
}
