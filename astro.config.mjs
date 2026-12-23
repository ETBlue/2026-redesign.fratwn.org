import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import displayFonts from './integrations/display-fonts.mjs';

export default defineConfig({
  site: 'https://etblue.github.io',
  base: '/2026-redesign.fratwn.org',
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
  ],
});
