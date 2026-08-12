# 福和會 fratwn.org — 2026 redesign

A rewrite of [www.fratwn.org](https://www.fratwn.org), the site of 福和會 (FRA
Taiwan), as a static site generated from structured content.

The site is trilingual — 繁體中文 / 日本語 / English — and archives the
organisation's events from 2018 onward.

**Status: in progress.** The build, routing, design system and legacy-URL
preservation are complete and tested. The real event content has *not* been
imported yet: `src/content/events/` currently holds two fixture events, and the
migration that converts the 40 legacy HTML files runs as a separate step. The
site is not yet deployed.

---

## Quick start

Requires **Node 22** (see `.nvmrc`). Odd-numbered Node releases are not supported
by Astro 7, so 21 and 23 will fail in confusing ways.

```bash
nvm use          # or otherwise switch to Node 22
npm install      # also generates .astro/ types via the prepare script
npm run dev      # http://localhost:4321/2026-redesign.fratwn.org/
```

Note the base path in that URL — the site is served from a subdirectory on
GitHub Pages, so the root `/` is not the site.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Vitest unit tests (103 at time of writing) |
| `npm run test:tz` | The same tests under two timezones — **see below** |
| `npm run images` | Re-fetch and resize originals from S3 into `src/images/` |
| `npm run prepare` | Regenerate `.astro/` types (runs automatically on install) |

### Why `test:tz` runs the suite twice

Event dates are **calendar dates**, not timestamps: an event on 2026-05-02
happened on that date regardless of where you read the page. The code guards this
with two halves — dates are built with `Date.UTC(...)` *and* formatted with
`timeZone: 'UTC'`.

Those halves fail in opposite directions. Dropping `timeZone: 'UTC'` shows up
west of UTC; dropping `Date.UTC(...)` shows up **only east** of UTC. So the script
runs `America/New_York` and `Asia/Tokyo`. Don't delete either pass as redundant —
CI usually runs under UTC and would catch neither.

---

## How content works

Each event is a directory. Language-neutral facts live in `event.yaml`;
translated prose lives in a file per locale:

```
src/content/events/20260502/
├── event.yaml     # date, section, gallery, links — identical in all languages
├── zh-tw.md       # required: every other locale falls back to it
├── ja.md          # optional
└── en.md          # optional
```

```yaml
# event.yaml
date: "2026-05-02"          # quotes are MANDATORY — see below
dateEnd: "2026-05-04"       # optional, multi-day events only
section: domestic           # domestic | international
gallery:
  - 20260502_01.jpg         # filenames in src/images/
  - 20260502_02.jpg
hero: 20260502_01.jpg       # optional, defaults to gallery[0]
links:                      # optional, external press coverage
  - url: https://example.com/report
    source: 自由時報
```

```markdown
---
title: 數位平台反詐欺治理國是論壇
summary: 一句話摘要,用於列表頁。
translation: human          # human | ai
---

Body paragraphs in Markdown.
```

The split exists because a 37-image gallery is identical in all three languages.
Storing it three times would be three chances to drift — which is exactly the bug
class this rewrite removes.

### Untranslated events are shown, not hidden

Most events have Chinese prose only. Rather than hiding them from English and
Japanese visitors — which would leave those archives nearly empty — every event
exists in every locale. Where a translation is missing, the page shows the
Chinese original wrapped in `<div lang="zh-Hant">` under a notice.

That `lang` attribute is load-bearing, not decoration: it is what makes Chrome and
Safari offer to translate the block, and what stops a screen reader pronouncing
Chinese with an English voice.

Relatedly, **listing cards are deliberately not one big clickable block**. Only
the title, thumbnail and "more…" link are anchors, so the prose stays selectable
and a visitor can copy it into a translation tool. Please don't "improve" this
into a full-card click target.

---

## Conventions that will trip you up

These are all enforced by tests or the build, but knowing them saves time:

- **Quote dates in YAML.** An unquoted `2026-05-02` is parsed as a native
  timestamp under YAML 1.1, and the schema rejects `Date` objects by design.
- **No images in `public/`.** Assets there get neither the base-path prefix nor
  optimisation, so they 404 on the deployed subpath. Everything image-shaped
  lives in `src/images/` and is loaded via `src/lib/images.ts`.
- **Internal links go through `getRelativeLocaleUrl()`** from `astro:i18n`. Astro
  does not automatically prefix `<a href>` with the base path.
- **The site ships zero JavaScript**, with one exception: the legacy redirect
  stubs contain a small inline script, because a URL fragment is never sent to
  the server and `#20260502` can only be mapped client-side.
- **Responsive layout is CSS-only.** The old site kept parallel `#PC` and
  `#mobile` copies of every page in sync by hand and they drifted invisibly. Two
  markup variants exist only for the nav and year selector — different
  interaction models CSS cannot bridge — and both are generated from one array.

---

## Layout

```
src/
├── content/events/   # one directory per event
├── content/pages/    # about, conservative-values, daily-news, forum
├── images/           # 1,087 committed web-sized derivatives (~160 MB)
├── lib/              # locale, translation, year-nav, events, images, legacy-map
├── components/       # EventCard, Gallery, Hero, YearNav, SeoHead, …
├── layouts/          # BaseLayout
├── pages/            # routes
└── styles/           # tokens.css, base.css
scripts/              # prepare-images.mjs, migrate-legacy.mjs
legacy/               # frozen snapshot of the old site — not built
docs/                 # audit, decisions, spec, plan
```

### URLs

All three locales are prefixed; `/` redirects to `/zh-tw/`.

```
/zh-tw/                      /zh-tw/domestic/          # current year
/zh-tw/domestic/2019/        /zh-tw/events/20260502/
/zh-tw/about/                /Domestic.html            # legacy, redirects
```

Every legacy URL survives as a stub with a canonical link, and `#YYYYMMDD`
anchors map to their event page.

---

## Images

Full-resolution originals stay on S3; the repo carries web-sized derivatives
(longest edge 1600 px). `npm run images` fetches anything missing and is
resumable — it never refetches a file already present.

Gallery images carry a `data-archive` attribute holding the S3 URL of the
original. Astro fingerprints derivative filenames, so this is the only path back
from a rendered page to its source photograph:

```js
$$('[data-archive]').map(e => e.dataset.archive)
```

---

## Background reading

The reasoning behind the design is written down, and is worth skimming before
making structural changes:

| Document | What it covers |
|---|---|
| [`docs/legacy-site-audit.md`](docs/legacy-site-audit.md) | What the old site is, measured |
| [`docs/decisions.md`](docs/decisions.md) | Decisions 1–15, with rejected alternatives |
| [`docs/superpowers/specs/`](docs/superpowers/specs/) | The approved design spec |
| [`docs/superpowers/plans/`](docs/superpowers/plans/) | The implementation plan |

Open questions still outstanding are listed in the spec's "Open questions"
section — notably the fate of the Elfsight embed and of `FRAregulation2020.pdf`,
which returns 403 on the live site.

## Deployment

GitHub Pages, built by GitHub Actions, served from
`https://etblue.github.io/2026-redesign.fratwn.org/`.

If the site later moves to a custom domain, change `base` to `/` and `site` to
the domain in `astro.config.mjs`, and add a `public/CNAME`. Every URL in the
build derives from those two values.
