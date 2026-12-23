// src/lib/type.ts
// TEMPORARY: a trial of serif display type, to compare with the current
// sans. Remove it when the type is chosen (this file, type-fonts.ts, the
// pages under src/pages/fonts/, the code in BaseLayout.astro, the
// `data-type="serif"` rules in tokens.css and base.css, and the tests).
//
// `sans` is the current type and the default. `serif` sets the display text
// (slogan, titles, headings, quotations, large numerals) in a serif: Noto
// Serif TC, Noto Serif JP and Spectral. Reading text and controls stay sans.
// See docs/design/roundtable.md and docs/design/type/.
import type { Locale } from './locale';

export const TYPES = ['sans', 'serif'] as const;
export type TypeChoice = (typeof TYPES)[number];
export const DEFAULT_TYPE: TypeChoice = 'sans';

/** The type a build uses: FRA_TYPE, or sans for nothing or an unknown value. */
export function resolveType(value: string | undefined): TypeChoice {
  return (TYPES as readonly string[]).includes(value ?? '') ? (value as TypeChoice) : DEFAULT_TYPE;
}

/** The value of `data-type` on <html>. Sans is the base, so it needs none. */
export function typeAttr(type: TypeChoice): TypeChoice | undefined {
  return type === DEFAULT_TYPE ? undefined : type;
}

/** The font stylesheets, one for each family. */
export const SERIF_SETS = ['latin', 'tc', 'jp'] as const;
export type SerifSet = (typeof SERIF_SETS)[number];

/**
 * The font stylesheets a page of this locale needs. Every page gets the TW
 * faces, because ja and en pages hold TW Mandarin names and titles. A
 * stylesheet only lists the font files; the browser downloads a file when
 * the page shows a character from it.
 */
export function serifSets(locale: Locale): SerifSet[] {
  if (locale === 'ja') return ['jp', 'tc'];
  if (locale === 'en') return ['latin', 'tc'];
  return ['tc'];
}

/**
 * The preview switch. A page opened with ?type=serif shows the serif type,
 * and the browser tab remembers it (sessionStorage); ?type=sans goes back.
 * There is no visible control. Unknown values are ignored. It runs inline in
 * <head>, before the first paint. When the serif is on, it adds the font
 * stylesheets (`hrefs`); with the sans, the page asks for no font at all.
 * `linked` is true in a build with FRA_TYPE=serif, where the layout already
 * links the stylesheets.
 */
export function typePreviewScript(hrefs: string[], linked = false): string {
  const links = hrefs.map((h) => `<link rel="stylesheet" href="${h}">`).join('');
  return `(function(){var k='fra-type',ok=${JSON.stringify(TYPES).replace(/"/g, "'")},d=document,e=d.documentElement,` +
    `t=new URLSearchParams(location.search).get('type'),s;` +
    `try{s=window.sessionStorage}catch(x){}` +
    `try{if(ok.indexOf(t)>-1){if(s)s.setItem(k,t)}else t=s&&s.getItem(k)}catch(x){}` +
    `if(ok.indexOf(t)>-1)e.setAttribute('data-type',t)` +
    (linked ? '' : `;if(e.getAttribute('data-type')=='serif')d.write(${JSON.stringify(links).replace(/</g, '\\x3c')})`) +
    `})()`;
}
