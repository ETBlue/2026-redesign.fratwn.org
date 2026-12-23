// src/lib/palette.ts
// The six colour schemes of 圓桌: green (default), blue, teal, warm,
// warm-green and classic.
// The colours live in src/styles/tokens.css, one block per scheme, selected
// by `data-palette` on <html>. See docs/design/roundtable.md and
// docs/design/palettes/.

export const PALETTES = ['green', 'blue', 'teal', 'warm', 'warm-green', 'classic'] as const;
export type Palette = (typeof PALETTES)[number];
export const DEFAULT_PALETTE: Palette = 'green';

/** The scheme a build uses: FRA_PALETTE, or green for nothing or an unknown value. */
export function resolvePalette(value: string | undefined): Palette {
  return (PALETTES as readonly string[]).includes(value ?? '') ? (value as Palette) : DEFAULT_PALETTE;
}

/** The value of `data-palette` on <html>. Green is the base block, so it needs none. */
export function paletteAttr(palette: Palette): Palette | undefined {
  return palette === DEFAULT_PALETTE ? undefined : palette;
}

// TEMPORARY: the preview switch. Remove it when one scheme is chosen
// (this constant, its <script> in BaseLayout.astro and its tests).
//
// A page opened with ?palette=<scheme> shows that scheme, and the
// browser tab remembers it (sessionStorage), so every next page in that tab
// uses it too. There is no visible control. Unknown values are ignored.
// It runs inline in <head>, before the first paint, so there is no flash.
export const PALETTE_PREVIEW_SCRIPT =
  `(function(){var k='fra-palette',ok=${JSON.stringify(PALETTES).replace(/"/g, "'")},` +
  `p=new URLSearchParams(location.search).get('palette'),s;` +
  `try{s=window.sessionStorage}catch(e){}` +
  `try{if(ok.indexOf(p)>-1){if(s)s.setItem(k,p)}else p=s&&s.getItem(k)}catch(e){}` +
  `if(ok.indexOf(p)>-1)document.documentElement.setAttribute('data-palette',p)})()`;
