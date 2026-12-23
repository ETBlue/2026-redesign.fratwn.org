// src/lib/area-globes.ts
//
// The four area globes of 十分鐘知天下. They are the organisation's own
// pictures from the old site, one per world area, made ready by
// scripts/make-area-globes.mjs (src/images/areas/).
import type { DailyNewsArea } from './daily-news';

/** The file name of each area's globe, without `.png`. */
export const AREA_GLOBE: Record<DailyNewsArea, string> = {
  印太: 'indo-pacific',
  歐俄: 'europe-russia',
  美洲: 'americas',
  亞非: 'asia-africa',
};

// TEMPORARY: two tints to choose from. `green` is the original picture;
// `teal` has the land in the site's teal. A page opened with ?globes=teal
// shows the teal set, and the browser tab remembers it (sessionStorage).
// ?globes=green switches back. When one tint is chosen, remove the script,
// the second <img> in AreaGlobe.astro and the files of the other tint.
export const GLOBE_TINTS = ['green', 'teal'] as const;

export const GLOBES_PREVIEW_SCRIPT =
  `(function(){var k='fra-globes',ok=${JSON.stringify(GLOBE_TINTS).replace(/"/g, "'")},` +
  `g=new URLSearchParams(location.search).get('globes'),s;` +
  `try{s=window.sessionStorage}catch(e){}` +
  `try{if(ok.indexOf(g)>-1){if(s)s.setItem(k,g)}else g=s&&s.getItem(k)}catch(e){}` +
  `if(ok.indexOf(g)>-1)document.documentElement.setAttribute('data-globes',g)})()`;
