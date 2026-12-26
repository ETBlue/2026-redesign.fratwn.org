# Deploy to Cloudflare

The same repository can be built for two hosts.

| | GitHub Pages (default) | Cloudflare Pages |
|---|---|---|
| Workflow | `.github/workflows/deploy.yml` | `.github/workflows/deploy-cloudflare.yml` |
| Address | `https://etblue.github.io/2026-redesign.fratwn.org/` | the root of a domain, for example `https://example.test/` |
| Old `.html` addresses | 2,300 HTML stubs | 81 rules in `_redirects` answer 2,231 addresses with a 301. 69 stubs stay. |
| Unknown address | `404.html`, the site's own 404 page | `404.html`, the same page |

The two workflows do not depend on each other. The Cloudflare one is skipped
until the repository variable `CLOUDFLARE_PAGES_PROJECT` is set.

## Why Cloudflare Pages and not Workers

Cloudflare's docs say to start a new static site on Workers. But a Worker only
takes a custom domain whose DNS is hosted on Cloudflare. A Pages project also
takes a subdomain whose DNS is hosted elsewhere, with one `CNAME` record. So
this setup uses Pages. `_redirects`, `_headers` and `404.html` have the same
format on Workers, so a later move needs a `wrangler.jsonc` file and a new
upload command, not a new build.

- <https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/>
- <https://developers.cloudflare.com/pages/configuration/custom-domains/>

## The limits, and where the site stands

From <https://developers.cloudflare.com/pages/platform/limits/>, free plan:

| Limit | Allowed | This site |
|---|---:|---:|
| Files in one deployment | 20,000 | 9,577 |
| Size of one file | 25 MiB | under 25 MiB |
| Static rules in `_redirects` | 2,000 | 7 |
| Pattern rules in `_redirects` | 100 | 74 |
| Characters in one rule | 1,000 | under 80 |
| Rules in `_headers` | 100 | 1, only on a test deploy |
| Builds a month | 500 | 0 |

The site is built on GitHub Actions and uploaded ready-made, so it uses none of
Cloudflare's builds.

## The environment variables of the build

`src/lib/deploy-env.mjs` reads them. With none set, `npm run build` is the
GitHub Pages build.

| Variable | Example | What it does |
|---|---|---|
| `SITE_URL` | `https://example.test` | The origin. Canonical links, `hreflang`, `og:` tags and the sitemap use it. No path allowed. |
| `BASE_PATH` | `/` | The folder the site lives in. Every internal link starts with it. |
| `SITE_NOINDEX` | `1` | Keeps search engines out. `robots.txt` disallows everything and names no sitemap. Every page gets `<meta name="robots" content="noindex, nofollow">`. A Cloudflare build also writes `_headers` with `X-Robots-Tag: noindex, nofollow` for every path. |
| `DEPLOY_TARGET` | `cloudflare` | Writes `_redirects`, and builds no stub for an address that `_redirects` covers. |

To build and check it on your own machine:

```
SITE_URL=https://example.test BASE_PATH=/ SITE_NOINDEX=1 DEPLOY_TARGET=cloudflare \
  npx astro build --outDir /tmp/dist-cf
SITE_URL=https://example.test BASE_PATH=/ SITE_NOINDEX=1 DEPLOY_TARGET=cloudflare \
  npm run check:links -- /tmp/dist-cf
```

`npm run check:links` reads every page and fails when an internal link, a
canonical URL, a sitemap URL or a redirect target has no file, when the
robots setup does not match the variables, or when the 404 page is missing,
can be indexed, has a relative link or is in a sitemap. Use `--outDir` so `dist/` stays the
default build: the tests read `dist/` and expect the default address.

## The 404 page

Every build writes `404.html` in the root folder of the site
(`src/pages/404.astro`). GitHub Pages and Cloudflare Pages both answer an
unknown address with that file and status 404. Without the file, Cloudflare
would answer an unknown address with the root `index.html` and status 200.

| Fact | Detail |
|---|---|
| Look | The site's layout: header, head band, footer, the same fonts and colours. |
| Languages | One file for all addresses. It holds the message in TW Mandarin, Japanese and English. TW Mandarin is shown in full, the two others in a short form. For an address under `/ja/` or `/en/` a small script shows that language in full. With no script the page still shows all three. The header and the footer are the TW Mandarin ones. |
| Links | The home page, 十分鐘知天下, 國內活動, 國際交流 and 關於本會, in each language. Every link and asset starts with the base path, because the page is shown at any depth. |
| Search engines | It always has `<meta name="robots" content="noindex">` (`noindex, nofollow` with `SITE_NOINDEX=1`). It has no canonical link and is in no sitemap. |
| Words | `src/lib/not-found.ts`. |
| Tests | `tests/not-found.test.ts`, and `npm run check:links`. |

## How the old addresses are answered

`src/lib/cloudflare-redirects.ts` makes `_redirects` from
`src/lib/legacy-map.ts`.

- **2,231 addresses get a 301.** 7 static rules cover the six 十分鐘知天下 year
  indexes and the one day that never had a page. 74 pattern rules cover the
  2,224 day pages, one rule for each month of each spelling, for example
  `/2024news/202412:day.html /zh-tw/conservative-values/daily-news/2024-12-:day/ 301`.
- **69 addresses stay HTML stubs.** These are the pages that carried links like
  `Domestic.html#20260502`. A server never sees the part after `#`, so only the
  script in the stub can send that visitor to the right event.
- A redirect wins over a file at the same path, so a redirected address gets no
  stub.
- If the map ever grows past the limits, the generator keeps stubs for the
  addresses that do not fit. Nothing is dropped.

Cloudflare also sends `Domestic.html` to `Domestic` with a 308 before it serves
the stub. The browser keeps the `#` part across that step, so the stub still
works.

## One-time setup

### In the Cloudflare dashboard

1. **Create the project.** Workers & Pages > Create > Pages > "Upload your
   static files" (Direct Upload). Choose a project name. Set the production
   branch to `main`. You do not need to upload anything by hand. The same from
   a terminal: `npx wrangler pages project create <name> --production-branch=main`.
   A Direct Upload project cannot be switched to Cloudflare's Git integration
   later. This workflow does not need it.
2. **Create an API token.** My Profile > API Tokens > Create Token > Custom
   token. Permission: Account > Cloudflare Pages > Edit. Limit it to the one
   account.
3. **Copy the account id.** It is on the Workers & Pages overview page, and on
   a zone's Overview page under "API".
4. **Add the custom domain**, after the first deployment (see below). Open the
   project > Custom domains > Set up a custom domain, and type the subdomain,
   for example `test.example.test`.
   - DNS hosted on Cloudflare: confirm, and Cloudflare adds the `CNAME` record.
   - DNS hosted elsewhere: at that DNS provider add
     `CNAME  test  <project>.pages.dev`.
   Always add the domain in the dashboard first. A `CNAME` record alone gives a
   522 error. If the domain has `CAA` records, they must allow Cloudflare's
   certificate authorities.

### In the GitHub repository

Settings > Secrets and variables > Actions.

| Kind | Name | Value |
|---|---|---|
| Variable | `CLOUDFLARE_PAGES_PROJECT` | The project name from step 1. Until it is set, the job is skipped. |
| Variable | `CLOUDFLARE_SITE_URL` | The address with `https://` and no path, for example `https://test.example.test`. |
| Variable | `CLOUDFLARE_SITE_NOINDEX` | Leave it unset to keep search engines out. Set it to `0` only for the real launch. |
| Secret | `CLOUDFLARE_API_TOKEN` | The token from step 2. |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | The id from step 3. |

The run logs of a public repository show the value of a variable. To keep the
address out of the logs, store `CLOUDFLARE_SITE_URL` as a secret with the same
name and do not set the variable.

Then run the workflow: Actions > "Deploy to Cloudflare Pages" > Run workflow.
After that it runs on every push to `main`.

### Check the deployment

Replace `https://test.example.test` with the address.

```
curl -sI https://test.example.test/zh-tw/ | grep -i -e '^HTTP' -e x-robots-tag
curl -sI https://test.example.test/2024news/20241231.html | grep -i -e '^HTTP' -e '^location'
curl -sI https://test.example.test/no-such-page/ | grep -i '^HTTP'
curl -s  https://test.example.test/robots.txt
```

Expected: `200` with `x-robots-tag: noindex, nofollow`. Then `301` to
`/zh-tw/conservative-values/daily-news/2024-12-31/`. Then `404`. Then
`Disallow: /`. Also open `https://test.example.test/Domestic.html#20260502` in
a browser: it must end on that event's page.

## What changes for the real launch

1. Point the project at the real domain: `CLOUDFLARE_SITE_URL` becomes
   `https://www.fratwn.org`.
2. Set `CLOUDFLARE_SITE_NOINDEX` to `0`. The robots meta tag and `_headers` go
   away, and `robots.txt` names the sitemap again.
3. Add `www.fratwn.org` as a custom domain of the project. The apex domain
   `fratwn.org` works on Pages only when the DNS zone is on Cloudflare.
4. Turn off the GitHub Pages workflow, or leave it as a second test copy.
5. Before the change, check `tests/coverage.test.ts`. Its scan of `dist/` counts
   every `www.fratwn.org` as a link to the old site. Once the site's own address
   is `www.fratwn.org`, a build made with that `SITE_URL` needs that scan to
   leave out the site's own canonical URLs.
