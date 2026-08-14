# Legacy site audit — www.fratwn.org

Snapshot taken 2026-08-10 from the live site. Source HTML/CSS is archived in
[`legacy/`](../legacy/) (40 HTML files + `fra.css`, 1.4 MB). Images and PDFs were
**not** downloaded — see [Assets](#assets).

This document records what the existing site is, so the rewrite can preserve
content and behaviour deliberately rather than by accident.

## Organisation

福和會 (FRA Taiwan) — a Taiwanese civil-society association promoting conservative
values, national defence/security policy advocacy, and citizen diplomacy with the
US and Japan. Founded 2018; the site archives events from 2018 to 2026.

## Hosting and delivery

Amazon S3 behind CloudFront (`x-amz-cf-pop: TPE53`). Plain static file serving —
no build step, no server-side logic, no CMS. Files are edited by hand and
uploaded. `last-modified` on the homepage was 2026-08-04.

## Page inventory

40 HTML files, flat in the web root except `2020news/`.

### Sections (× 3 languages)

| Section | 繁中 | 日本語 | English |
|---|---|---|---|
| Home | `index.html` | `indexJP.html` | `indexEN.html` |
| 保守價值 Conservative values | `Conserve.html` | `ConserveJP.html` | `ConserveEN.html` |
| 國內活動 Domestic activities | `Domestic.html` | `DomesticJP.html` | `DomesticEN.html` |
| 國際交流 International exchange | `International.html` | `InternationalJP.html` | `InternationalEN.html` |
| 關於本會 About | `About.html` | `AboutJP.html` | `AboutEN.html` |

### Year archives (繁中 only, except one)

`Domestic2018` … `Domestic2025` (8 files), `International2019` … `International2024`
(6 files), plus `International2020JP.html` — the sole translated archive.

### Standalone pages

`DailyNews.html` (十分鐘知天下 international news digest), `LeftorRight.html`
(左右大論壇 forum series), and `2020news/Z2020*.html` … `Z2021*.html` — 8 legacy
news pages from 2020–2021, orphaned from the main navigation structure.

### Content volume

Event blocks per page (`<p class="title">` count):

| Page | Events | Page | Events |
|---|---|---|---|
| About / EN / JP | 27 / 23 / 21 | Domestic2018 | 2 |
| Domestic (current) | 12 | Domestic2019 | 8 |
| DomesticEN / JP | 4 / 3 | Domestic2020 | 12 |
| International (current) | 7 | Domestic2021 | 6 |
| InternationalEN / JP | 5 / 4 | Domestic2022 | 10 |
| International2019 | 6 | Domestic2023 | 12 |
| International2020 / JP | 2 / 2 | Domestic2024 | 11 |
| International2021 | 8 | Domestic2025 | 14 |
| International2022 | 2 | | |
| International2023 | 2 | | |
| International2024 | 3 | | |

Roughly **210 event entries** in total across all languages, ~150 of them 繁中.

## Content model (implicit)

Every activity entry follows the same hand-repeated shape:

```html
<div id="20251211">
  <p class="title">福和會七週年年會</p>
  <article>
    <b>2025年12月11日</b>
    <b>subtitle / lede</b>
    <p>body paragraph</p>
    <p>…</p>
    <a target="_blank" href="…"><p>外部報導連結</p></a>
  </article>
  <img src="images/20251211_01.jpg" alt="…" />          <!-- hero -->
  <a href="images/20251211_02.jpg" target="_blank">
    <img class="thumbnail" src="images/20251211_02.jpg" /></a>  <!-- gallery, ×N -->
</div>
<div style="…lightseagreen…"></div>                      <!-- separator -->
```

So the natural content record is: **date, title, subtitle, body paragraphs,
external links, hero image, photo gallery** — keyed by `YYYYMMDD`, with a `-2`
suffix when two events share a date. Images follow `YYYYMMDD_NN.jpg`.

Two caveats for the migration:

- The `id="YYYYMMDD"` anchors are applied **inconsistently** — only 39 anchored
  IDs exist across the whole site (range `20220115`–`20260502`), while ~210 event
  blocks exist. Most entries are not linkable. Deep links that *do* exist
  (`International.html#20260411`, `Domestic.html#recent`) must keep working.
- Gallery sizes vary wildly: 334 thumbnails on `Domestic2025.html`, 37 on a single
  event. Whatever renders galleries must cope with dozens of images per entry.

## Layout and responsiveness

**There are no CSS media queries.** `fra.css` (226 lines, 17 classes: `.main`,
`.col`, `.rightcol`, `.middle`, `.maintxt`, `.thumbnail`, `.year`, `.menu`,
`.language`, `.footlogo`, …) targets a fixed **960 px** desktop layout only.

Responsiveness is instead implemented in JavaScript. Every page carries two
parallel markup trees, `<div id="PC">` and `<div id="mobile">`, and ~50 inline
`<script>` blocks that read `window.innerWidth` and reparent nodes when the
viewport is under 1000 px:

```js
var w = window.innerWidth;
if (w < 1000){
  const parent = document.getElementById("Dtitle");
  …
}
```

Consequences worth naming, since they are the reason for the rewrite:

- **Content is authored twice per page** — the PC and mobile trees must be kept
  in sync by hand, and drift between them is invisible until someone resizes.
- Breakpoint logic runs once at load, so it does not respond to rotation or resize.
- Styling is overwhelmingly inline (`style="width:960px;height:555px…"`), so the
  stylesheet is not the source of truth for appearance.

## Assets

1,129 unique asset references, all under a single flat `images/` directory.
Every one was measured by `HEAD` request on 2026-08-10; the full per-file
inventory is saved at [`legacy-asset-inventory.tsv`](legacy-asset-inventory.tsv)
(`filename → bytes → status`).

**Measured total: 1,124 files, 3.39 GB.** Mean 3.08 MB, median 0.64 MB —
the mean sits five times above the median because a long tail of camera-original
JPEGs dominates the total.

| Type | Files | Total |
|---|---|---|
| `.jpg` | ~1,087 | 3.38 GB |
| `.pdf` | 27 | 85.6 MB |
| `.png` | 3 | 1.2 MB |
| `.svg` | 7 | 0.9 MB |

Size distribution — **226 files over 6 MB account for 2.4 GB, 70 % of the
entire payload**:

| Bucket | Files | Total |
|---|---|---|
| < 0.1 MB | 102 | 5 MB |
| 0.1–0.5 MB | 409 | 101 MB |
| 0.5–1 MB | 80 | 53 MB |
| 1–3 MB | 134 | 252 MB |
| 3–6 MB | 154 | 638 MB |
| > 6 MB | 226 | 2,414 MB |

**Image weight is the site's biggest performance problem.** The largest file is
`20251211_35.jpg` at 15.2 MB; the homepage hero `20260411_01.jpg` is 14.4 MB.
These are unretouched camera originals, served as 220 px thumbnails via `width`
attributes — the browser downloads megabytes to paint a thumbnail. There are no
`srcset`, no modern formats, no lazy loading, and no explicit dimensions (so
layout shifts on load). A single event page such as `Domestic2025.html`
(334 thumbnails) can reference well over a gigabyte of imagery.

Five references could not be resolved and appear to be genuinely dead: four
placeholder filenames (`_____.jpg` and similar, all inside HTML comments in
`index.html`) and `FRAregulation2020.pdf`, which is linked from the About page
but returns 403.

*Later, on decision 17:* the fifth is dead but not lost. Only About's `#mobile`
tree links it; the `#PC` tree links `FRAregulation2024.pdf` — a later charter,
200 — for the same button. The 403 is drift between the two trees, not a missing
document.

## Other observations

- **No forms anywhere** — no contact form, no newsletter signup, no membership
  application. Nothing to migrate on that front.
- One third-party embed: `static.elfsight.com/platform/platform.js` on two pages.
- No analytics tag, no cookie banner, no sitemap, no `robots.txt`.
- Open Graph tags exist but are hand-maintained per page and stale
  (`og:url` points at `http://`, `og:description` still says 福和會2025民防聯合演訓
  while the hero shows a 2026 forum).
- No `lang` attribute on `<html>`, and no `hreflang` links between the three
  language variants — a real SEO gap for a trilingual site.
- Language switching is a plain link to a differently-named file; there is no
  path-based locale structure.
- Translation coverage is uneven: EN and JP carry the current-year sections and
  About, but almost none of the year archives.
- `<body style='font-family: "Microsoft JhengHei"'>` — the quoting inside a
  double-quoted attribute is malformed, and the font is Windows-only, so
  typography is unmanaged in practice.

## Implications for the rewrite

1. Collapse the PC/mobile duplication into one content source rendered responsively
   with real CSS — this alone halves the content surface area.
2. Model events as structured data (date, title, body, links, gallery) instead of
   hand-written HTML blocks, so the three languages and the year archives can be
   generated rather than maintained.
3. Treat image optimisation as a first-class feature, not a cleanup task.
   Resizing the 226 oversized originals alone reclaims 2.4 GB.
4. Decide where the 3.39 GB of photos live, and how they get referenced.
   *Decided:* web-sized derivatives in the repo, full-resolution originals stay
   on S3 as the archive.
5. Preserve existing URLs and anchors, or provide redirects.
