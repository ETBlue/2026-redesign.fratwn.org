// src/lib/area-globes.ts
//
// The four area globes of 十分鐘知天下. They are the organisation's own
// pictures from the old site (IndoAsia.png, EuroRussia.png, America.jpg,
// AsiaAfrica.jpg), one per world area, made ready by
// scripts/make-area-globes.mjs (src/images/areas/): the globe alone, with the
// land in the hue of the site's teal.
import type { DailyNewsArea } from './daily-news';

/** The file name of each area's globe, without `.png`. */
export const AREA_GLOBE: Record<DailyNewsArea, string> = {
  印太: 'indo-pacific',
  歐俄: 'europe-russia',
  美洲: 'americas',
  亞非: 'asia-africa',
};
