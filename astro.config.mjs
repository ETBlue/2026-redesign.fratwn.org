import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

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
    sitemap({ i18n: { defaultLocale: 'zh-tw', locales: { 'zh-tw': 'zh-TW', ja: 'ja', en: 'en' } } }),
  ],
});
