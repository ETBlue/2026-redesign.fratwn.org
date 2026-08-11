import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://etblue.github.io',
  base: '/fratwn',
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
});
