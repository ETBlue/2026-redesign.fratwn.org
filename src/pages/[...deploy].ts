// src/pages/[...deploy].ts
//
// The files only a Cloudflare build has (DEPLOY_TARGET=cloudflare):
//
//   _redirects  A 301 rule for each old address that never carried a `#` link.
//   _headers    Only with SITE_NOINDEX=1: `X-Robots-Tag` on every path.
//
// Any other build gets no file from this route, so the GitHub Pages output
// does not change.
//
// `404.html` is not made here. It is a page of its own, src/pages/404.astro,
// and every build has it.
//
// It is an endpoint with a rest parameter for the same reason as
// [...legacy].html.ts: Astro writes an endpoint to disk under its exact path,
// and a file in src/pages/ whose name starts with `_` is never a route.
import type { APIRoute } from 'astro';
import { LEGACY_PATHS } from '../lib/legacy-map';
import { headersFile, planRedirects, redirectsFile } from '../lib/cloudflare-redirects';
import { basePrefix, isCloudflare, noIndex } from '../lib/deploy-env.mjs';

export async function getStaticPaths() {
  if (!isCloudflare()) return [];
  const prefix = basePrefix();
  const files: Array<{ name: string; body: string; type: string }> = [
    { name: '_redirects', body: redirectsFile(planRedirects(LEGACY_PATHS, { prefix })), type: 'text/plain' },
  ];
  const headers = headersFile({ prefix, noIndex: noIndex() });
  if (headers) files.push({ name: '_headers', body: headers, type: 'text/plain' });
  return files.map(({ name, body, type }) => ({ params: { deploy: name }, props: { body, type } }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(props.body as string, { headers: { 'Content-Type': props.type as string } });
