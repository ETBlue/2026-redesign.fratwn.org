// src/pages/robots.txt.ts
import type { APIRoute } from 'astro';
import { noIndex } from '../lib/deploy-env.mjs';

export const GET: APIRoute = ({ site }) => {
  // A test deploy keeps every crawler out and names no sitemap.
  if (noIndex()) {
    return new Response('User-agent: *\nDisallow: /\n', {
      headers: { 'Content-Type': 'text/plain' },
    });
  }
  // `site` is documented as "without base" — appending the sitemap filename
  // directly to it drops the `/fratwn` prefix and 404s once deployed.
  // import.meta.env.BASE_URL carries the configured base (with trailing
  // slash, per trailingSlash: 'always'), so join through that instead.
  const sitemapUrl = new URL(`${import.meta.env.BASE_URL}sitemap-index.xml`, site).href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`, {
    headers: { 'Content-Type': 'text/plain' },
  });
};
