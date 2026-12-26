import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import buildInfoFile from './integrations/build-info.mjs';
import displayFonts from './integrations/display-fonts.mjs';
import { basePath, siteUrl } from './src/lib/deploy-env.mjs';

export default defineConfig({
  // The address comes from SITE_URL and BASE_PATH. With neither set, it is the
  // GitHub Pages test address. See src/lib/deploy-env.mjs.
  site: siteUrl(),
  base: basePath(),
  trailingSlash: 'always',
  i18n: {
    defaultLocale: 'zh-tw',
    locales: ['zh-tw', 'ja', 'en'],
    routing: { prefixDefaultLocale: true },
  },
  image: {
    responsiveStyles: true,
    breakpoints: [640, 960, 1280, 1600],
  },
  integrations: [
    // The font files of the display type, made from the built pages. Keep it first:
    // it rewrites the pages' <head>.
    displayFonts(),
    sitemap({ i18n: { defaultLocale: 'zh-tw', locales: { 'zh-tw': 'zh-TW', ja: 'ja', en: 'en' } } }),
    // The address of this build, for the tests that read dist/.
    buildInfoFile(),
  ],
});
