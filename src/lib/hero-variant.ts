// src/lib/hero-variant.ts
// TEMPORARY: two other forms of the name row on the home hero, to compare.
// Remove this file, its <script> in BaseLayout.astro, the `[data-hero]` rules
// in base.css and tests/hero-variant.test.ts when one form is chosen.
//
//   row       the name as it is now: dark 魏碑體 on the page, under a rule
//   banner-a  the name in white on a plain block of the banner teal
//   banner-b  as banner-a, with details of the printed banner: the
//             registered logo, white stripes at the right end, a hem line
//
// A page opened with ?hero=<form> shows that form, and the browser tab
// remembers it (sessionStorage). There is no visible control. Unknown values
// are ignored. It works beside ?palette= and does not change it.

export const HERO_VARIANTS = ['row', 'banner-a', 'banner-b'] as const;
export type HeroVariant = (typeof HERO_VARIANTS)[number];

// The printed banner is #00a89c. White on it is 2.97:1, a little under the
// 3:1 that large text needs. This is the same hue, one step darker: 3.1:1.
export const HERO_BANNER = '#00a397';

export const HERO_PREVIEW_SCRIPT =
  `(function(){var k='fra-hero',ok=${JSON.stringify(HERO_VARIANTS).replace(/"/g, "'")},` +
  `p=new URLSearchParams(location.search).get('hero'),s;` +
  `try{s=window.sessionStorage}catch(e){}` +
  `try{if(ok.indexOf(p)>-1){if(s)s.setItem(k,p)}else p=s&&s.getItem(k)}catch(e){}` +
  `if(ok.indexOf(p)>-1)document.documentElement.setAttribute('data-hero',p)})()`;
