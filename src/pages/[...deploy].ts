// src/pages/[...deploy].ts
//
// The files only a Cloudflare build has (DEPLOY_TARGET=cloudflare):
//
//   _redirects  A 301 rule for each old address that never carried a `#` link.
//   _headers    Only with SITE_NOINDEX=1: `X-Robots-Tag` on every path.
//   404.html    Without one, Cloudflare answers an unknown path with the root
//               index.html and status 200.
//
// Any other build gets no file from this route, so the GitHub Pages output
// does not change.
//
// It is an endpoint with a rest parameter for the same reason as
// [...legacy].html.ts: Astro writes an endpoint to disk under its exact path,
// and a file in src/pages/ whose name starts with `_` is never a route.
import type { APIRoute } from 'astro';
import { LEGACY_PATHS } from '../lib/legacy-map';
import { headersFile, planRedirects, redirectsFile } from '../lib/cloudflare-redirects';
import { basePrefix, isCloudflare, noIndex } from '../lib/deploy-env.mjs';

function notFoundPage(prefix: string): string {
  const robots = noIndex() ? '    <meta name="robots" content="noindex, nofollow" />\n' : '';
  return `<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
${robots}    <title>找不到頁面 — 福和會</title>
    <style>
      body { margin: 0; padding: 4rem 1.5rem; font-family: system-ui, sans-serif; line-height: 1.7; text-align: center; color: #222; }
      h1 { font-size: 1.5rem; }
      a { color: inherit; }
    </style>
  </head>
  <body>
    <h1>找不到頁面</h1>
    <p lang="zh-Hant"><a href="${prefix}/zh-tw/">回到福和會首頁</a></p>
    <p lang="ja">ページが見つかりません。<a href="${prefix}/ja/">ホームへ</a></p>
    <p lang="en">Page not found. <a href="${prefix}/en/">Go to the home page</a></p>
  </body>
</html>
`;
}

export async function getStaticPaths() {
  if (!isCloudflare()) return [];
  const prefix = basePrefix();
  const files: Array<{ name: string; body: string; type: string }> = [
    { name: '_redirects', body: redirectsFile(planRedirects(LEGACY_PATHS, { prefix })), type: 'text/plain' },
    { name: '404.html', body: notFoundPage(prefix), type: 'text/html; charset=utf-8' },
  ];
  const headers = headersFile({ prefix, noIndex: noIndex() });
  if (headers) files.push({ name: '_headers', body: headers, type: 'text/plain' });
  return files.map(({ name, body, type }) => ({ params: { deploy: name }, props: { body, type } }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(props.body as string, { headers: { 'Content-Type': props.type as string } });
