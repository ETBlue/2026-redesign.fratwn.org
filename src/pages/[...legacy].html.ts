// src/pages/[...legacy].html.ts
//
// One redirect stub per legacy URL (Domestic.html, DomesticEN.html,
// Domestic2019.html, ...), each written as a literal *.html file rather
// than the directory-style output (Domestic/index.html) every other route
// on this site uses.
//
// That's deliberate, not an inconsistency: search results, other sites,
// and people's own bookmarks point at the old filenames verbatim. Serving
// them at a *different* URL shape (even one that 301s at the HTTP layer,
// which GitHub Pages can't do anyway) still 404s every inbound link that
// was typed or clicked as "...Domestic.html".
//
// This file is a plain endpoint (a .ts route, not .astro) specifically
// because endpoints are the one route kind Astro always writes to disk
// using its route pathname verbatim, regardless of the site-wide
// build.format setting (see output-filename.js in Astro's core, which
// special-cases `routeData.type === "endpoint"` before format is ever
// consulted). Flipping build.format globally instead would have been the
// wrong tool: 'file' fights trailingSlash: 'always', and 'preserve' keys
// off whether the *source filename's basename* is literally "index" —
// which would silently convert the already-working directory-style output
// of [page].astro, [section]/[year].astro, and events/[slug].astro (none
// of them named index.astro) into unwanted *.html files too.
//
// The literal ".html" segment survives because Astro's route parser only
// strips the file's *last* recognized extension (.ts here) when deriving a
// route from a filename — so "[...legacy].html.ts" becomes the route
// "/[...legacy].html", with ".html" staying put as part of every path this
// route matches.
import type { APIRoute } from 'astro';
import { getRelativeLocaleUrl, getAbsoluteLocaleUrl } from 'astro:i18n';
import { LEGACY_PATHS, EVENT_ANCHORS, type LegacyTarget } from '../lib/legacy-map';
import { planRedirects } from '../lib/cloudflare-redirects';
import { basePrefix, isCloudflare, noIndex } from '../lib/deploy-env.mjs';

export async function getStaticPaths() {
  // A Cloudflare build answers most old addresses with a real 301 from
  // `_redirects` (src/pages/[...deploy].ts), so those need no stub. The
  // addresses that carried `#YYYYMMDD` links keep their stub on every host.
  const redirected = isCloudflare()
    ? planRedirects(LEGACY_PATHS, { prefix: basePrefix() }).redirected
    : new Set<string>();
  return Object.entries(LEGACY_PATHS)
    .filter(([file]) => !redirected.has(file))
    // index.html is the one entry that isn't a distinct page: it targets
    // the same zh-tw home the root src/pages/index.astro redirect stub
    // already renders to dist/index.html. GitHub Pages serves that same
    // physical file for both "/" and "/index.html" requests, so a second
    // stub here would just collide with (or duplicate) the root page's
    // output for no benefit.
    .filter(([file]) => file !== 'index.html')
    .map(([file, target]) => ({
      params: { legacy: file.replace(/\.html$/, '') },
      props: { target },
    }));
}

export const GET: APIRoute = ({ props }) => {
  const target = props.target as LegacyTarget;
  const dest = getRelativeLocaleUrl(target.locale, target.path);
  const canonical = getAbsoluteLocaleUrl(target.locale, target.path);
  const base = import.meta.env.BASE_URL;

  // Only the pages that carried `#YYYYMMDD` deep links get the anchor script.
  // The 2,225 day-page stubs never had a fragment, and the script embeds the
  // whole EVENT_ANCHORS table, so putting it on all of them would add roughly
  // 20 MB of identical JavaScript to the build for nothing.
  const anchorScript =
    target.anchors === false
      ? ''
      : `    <script>
      (function () {
        // #YYYYMMDD (or an irregular id in the alias map) points at one
        // event's write-up, not the section listing the meta refresh above
        // sends everyone else to. Fragments never reach the server, so this
        // is the only place that redirect can happen — and it has to fail
        // silently into the meta refresh above if the hash isn't one we
        // recognize.
        //
        // The table is the whole anchor id -> URL segment map, not just the
        // irregular ids: decision 22 made the URL date-plus-slug, so an
        // anchor id can no longer be pasted into the path.
        var locale = ${JSON.stringify(target.locale)};
        var base = ${JSON.stringify(base)};
        var anchors = ${JSON.stringify(EVENT_ANCHORS)};
        var id = location.hash.replace(/^#/, '');
        if (!id) return;
        var segment = anchors[id];
        if (segment) location.replace(base + locale + '/events/' + segment + '/');
      })();
    </script>
`;

  const robots = noIndex() ? '    <meta name="robots" content="noindex, nofollow" />\n' : '';

  const html = `<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="utf-8" />
${robots}    <link rel="canonical" href="${canonical}" />
    <meta http-equiv="refresh" content="0; url=${dest}" />
    <title>已搬遷 — 福和會</title>
${anchorScript}  </head>
  <body>
    <p>此頁面已搬遷。<a href="${dest}">前往新頁面</a></p>
  </body>
</html>
`;

  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
};
