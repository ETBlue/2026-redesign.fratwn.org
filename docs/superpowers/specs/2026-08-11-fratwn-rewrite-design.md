# Design spec — fratwn.org rewrite

**Status:** awaiting review
**Date:** 2026-08-11
**Supersedes:** nothing. **Derived from:** [`../../decisions.md`](../../decisions.md) (decisions 1–14),
[`../../legacy-site-audit.md`](../../legacy-site-audit.md).

This spec is the implementable form of the approved design. Where it adds detail
the decisions log did not carry, that detail is marked **[new]** and is open to
objection. Where something is genuinely undecided it is in [§12 Open questions](#12-open-questions),
not invented here.

---

## 1. Goal

Replace the 40 hand-maintained HTML files at www.fratwn.org with a static site
generated from structured content: same content, all three languages, all years,
new design, responsive without JavaScript.

Two measured facts drive the whole design:

- Content is authored **twice per page** — parallel `#PC` and `#mobile` trees kept
  in sync by hand, with ~50 inline scripts reading `window.innerWidth` once at
  load. Drift between the trees is invisible until someone resizes.
- **3.39 GB of camera originals** are served as 220 px thumbnails. 226 files over
  6 MB account for 70 % of the payload; the largest is 15.2 MB.

## 2. Scope

**In:** all ~210 event entries (~150 繁中), all three locales, every archive year
2018–2026, the five sections, the standalone pages, legacy URL preservation,
image optimisation, GitHub Pages preview deployment.

**Out of this phase:** a CMS (the content model must not foreclose one),
AI-generated translations (schema support ships, content does not — decision 12),
production hosting choice (deferred until the owner reviews the preview),
analytics, forms (none exist on the current site).

## 3. Stack

| | |
|---|---|
| Generator | **Astro 7.2.0** |
| Runtime | **Node ≥ 22.12.0** (odd-numbered releases unsupported) |
| Package manager | npm (lockfile committed) |
| JavaScript shipped to the browser | **none** |
| Deployment | GitHub Actions → GitHub Pages |

Verified against a real build on 2026-08-11, not documentation alone:

- `base` prefixing is correct on every emitted URL, including every `srcset`
  entry and `<Picture>`'s AVIF/WebP `<source srcset>`. `dist/` stays flat.
- **`public/` images receive neither the base prefix nor optimisation** — a
  `public/` image on a project subpath 404s. Everything image-shaped lives in
  `src/`.
- **Internal `<a href>` is not auto-prefixed.** All internal links go through
  `getRelativeLocaleUrl()` or `import.meta.env.BASE_URL`. This is a lint-able
  invariant; see [§14](#14-acceptance-criteria).
- Measured 200 images → 1,400 derivatives, 11.6 s cold / 0.67 s warm.
  Extrapolated ~1,100 images ≈ 7,700 derivatives, ~65 s cold on a developer Mac
  and materially slower on a 2-core runner.
- `image.responsiveStyles` defaults to `false`; enable explicitly.

## 4. Repository layout

```
/
├─ src/
│  ├─ content/
│  │  ├─ events/
│  │  │  └─ 20251211/
│  │  │     ├─ event.yaml          # language-neutral facts
│  │  │     ├─ zh-tw.md            # prose; may be absent
│  │  │     ├─ ja.md               # may be absent
│  │  │     └─ en.md               # may be absent
│  │  └─ pages/                    # about, conservative-values, standalone
│  │     └─ about/{zh-tw,ja,en}.md
│  ├─ images/                      # committed web-sized derivatives
│  ├─ components/
│  ├─ layouts/
│  ├─ pages/
│  └─ styles/
├─ scripts/                        # one-shot migration + image prep
├─ docs/                           # audit, decisions, this spec
├─ legacy/                         # frozen snapshot, not built
└─ .github/workflows/deploy.yml
```

**[new] — directory-per-event.** Decision 8 specified sibling files named
`20251211.zh-tw.md`. This spec uses a directory per event instead. The split is
unchanged — language-neutral facts in one file, prose per locale in siblings —
but ~210 events × up to 4 files would otherwise put ~840 files in one flat
directory. Object if you prefer the flat form; nothing else depends on it.

`legacy/` is excluded from the build and kept as the source of truth for the
migration until it is verified complete.

`.gitignore` must include `.superpowers/` (brainstorming mockups), `dist/`,
`node_modules/`, `.astro/`.

## 5. Content model

### 5.1 `event.yaml` — language-neutral

```yaml
date: "2025-12-11"            # required, ISO string. Quotes mandatory — see below.
dateEnd: "2025-12-13"         # optional; multi-day events only
section: domestic             # domestic | international
gallery:                      # ordered; filenames relative to src/images/
  - 20251211_01.jpg
  - 20251211_02.jpg
hero: 20251211_01.jpg         # optional; defaults to gallery[0]
links:                        # optional; external press coverage
  - url: https://news.ltn.com.tw/...
    source: 自由時報
```

Stored once because it is identical in all three languages. A 37-image gallery
written out three times is three chances to drift — the exact failure being
removed from `#PC`/`#mobile`.

The event's slug is its directory name: `YYYYMMDD`, with a `-2` suffix when two
events share a date.

**The slug is always the start date**, `YYYYMMDD`, regardless of the legacy id.
Of 30 anchored legacy ids, 29 are already exactly `YYYYMMDD`; one is not —
`Domestic.html` carries `id="2026041113"`, a multi-day exercise encoded as start
date plus end day. That becomes `20260411`, with the range now carried properly
by `dateEnd` rather than smuggled into the identifier.

**This creates one collision, and the tie-break rule is load-bearing.** Two
distinct events start on 2026-04-11: `International.html#20260411`
(「民主之盾:第一島鏈全社會韌性合作」論壇, single day) and
`Domestic.html#2026041113` (福和會2026民防聯合演訓, 11–13 April). The rule:

1. An event whose **legacy id is exactly the start date keeps that slug.** This is
   not cosmetic — `International.html#20260411` is a real inbound deep link, and
   any other assignment would break it.
2. Remaining same-day events take `-2`, `-3` …, ordered by section then title so
   assignment is stable across runs rather than dependent on file traversal order.

So 民防聯合演訓 becomes `20260411-2`.

**Irregular legacy ids therefore need an alias map**, since §7's anchor handling
can no longer be a literal pass-through. Exactly one entry exists today:
`2026041113 → 20260411-2`. The map is small and explicit precisely because the
irregularity is rare; a general transformation would be more code and less
obvious.

`date` is always the true start date and remains the sole basis for ordering.

**Multi-day events carry `dateEnd`.** The source contains real ranges —
`2019年2月27日~2019年3月2日`, `2019年8月31日、2019年9月1日`, `2019年2月17日 至3月2日` — and
`2026041113` is the same fact encoded in an id. `date` is always the first day and
remains the only ordering key; `dateEnd` is display-only.

**Date values must be quoted in YAML.** Discovered during implementation, not
design: YAML 1.1 implicit typing resolves an unquoted `2026-05-02` scalar to a
native timestamp, so `js-yaml` — the parser Astro's `glob()` loader uses — hands
the schema a `Date` object rather than a string. The schema rejects `Date` by
design, so unquoted dates fail the build. This is the string-storage rule
enforcing itself one layer earlier than expected, and it applies to every
hand-written fixture and to everything the migration script emits.

**Dates are calendar dates, never instants.** They carry no time and no timezone,
and are never converted to the viewer's timezone. `2026-05-02` is the Taipei
calendar date because that is what 福和會 wrote, and the event did not happen on
May 1 for a reader in California. Only the *language* of the rendering varies by
locale. See the plan's `formatEventDate` for the mechanism that guarantees this.

**[new] — `links[].source` is language-neutral.** It carries the outlet's own
name (自由時報, 中央社), which is a proper noun and is not translated. If a
per-locale override is ever wanted, adding an optional `source_i18n` map is
additive and breaks nothing.

### 5.2 `{locale}.md` — translated prose

```yaml
---
title: 福和會七週年年會
subtitle: 會員大會暨七週年慶祝活動        # optional
summary: 福和會於台北舉行七週年年會…      # optional; listing card text
translation: human                      # human | ai
---

Body paragraphs in Markdown.
```

`summary` falls back to the first ~80 characters of the body if absent.
`translation` defaults to `human`. Translators receive only these files and
cannot disturb image data.

### 5.3 Validation

Both files are schema-validated via Astro content collections with Zod. A
malformed entry **fails the build** rather than shipping. Specifically enforced:

- `date` parses and matches the directory name
- `dateEnd`, when present, is strictly after `date`
- `section` is a known value
- every `gallery` and `hero` filename exists in `src/images/`
- every `links[].url` is a well-formed absolute URL
- at minimum a `zh-tw.md` exists for every event (the fallback source must exist)

### 5.4 Three translation states

Per event per locale, the renderer keys off exactly three states:

| State | Rendering |
|---|---|
| Locale file absent | 繁中 prose in `<div lang="zh-Hant">`, under a notice naming the gap and linking to the Chinese page |
| `translation: ai` | Translated prose under an "AI-generated, not yet reviewed" notice |
| `translation: human` | Translated prose, no notice |

The `lang` attribute is load-bearing, not decoration: it is what makes Chrome and
Safari offer to translate that block, and what stops a screen reader pronouncing
Chinese with an English voice. It is what makes "the visitor can translate it
themselves" actually true.

**No AI translations are generated in this phase.** The state exists so that
adding them later is writing files — the build, the URLs and the renderer do not
change.

## 6. Routing and i18n

### 6.1 Configuration

```js
i18n: {
  locales: ['zh-tw', 'ja', 'en'],
  defaultLocale: 'zh-tw',
  routing: { prefixDefaultLocale: true, redirectToDefaultLocale: true },
}
```

Folder names must match `locales` exactly — Astro's i18n routing is
folder-driven.

### 6.2 URL map

| Page | URL |
|---|---|
| Root | `/` → redirect to `/zh-tw/` |
| Home | `/{locale}/` |
| Section, current year | `/{locale}/domestic/`, `/{locale}/international/` |
| Section, archive year | `/{locale}/domestic/2019/` |
| Event | `/{locale}/events/20251211/` |
| Conservative values | `/{locale}/conservative-values/` |
| About | `/{locale}/about/` |
| Daily news **[new]** | `/{locale}/daily-news/` |
| Forum **[new]** | `/{locale}/forum/` |

**[new] — how the root redirect works.** A static host cannot issue a 302, so
`/index.html` is a generated stub carrying `<meta http-equiv="refresh">` plus
`<link rel="canonical" href="/zh-tw/">`. Meta-refresh, not JavaScript, so
criterion 8 in §14 still holds. This is the same mechanism as the legacy stubs in
§7 and shares their template.

All three locales are prefixed. A bare `/` is ambiguous between "the site" and
"the Chinese site", which complicates `hreflang` and `x-default` and would give
Chinese pages a different URL shape from the other two — a special case the
language switcher and the redirect map would both have to carry. Accepted cost:
one redirect hop on the homepage.

Path-based, not `?lang=`: static hosts ignore the query string, so `?lang=` would
force client-side switching (mandatory JS, triple page weight, one indexable URL
per page) and `hreflang` requires distinct URLs to function at all. Google
independently lists URL parameters as *"Not recommended"* for localised sites.

### 6.3 Events are pages

Each event gets its own URL, 1:1 with its content directory. Year and section
pages become listings.

Today only **39 of ~210** entries carry an `id`, so most are not linkable at all.
As pages, all are addressable, each with its own `<title>` and Open Graph data,
so a shared link previews as that event. Browsing a year drops from over a
gigabyte (`Domestic2025.html`, 334 thumbnails) to a few hundred KB, with
galleries loaded only by visitors who open an event.

Every event exists in every locale — see §5.4. Listings show every event in
every locale, falling back to the Chinese title. Hiding untranslated events would
leave EN and JP with a handful of entries against ~150, making the organisation
look like it has almost no history and rendering 2018–2024 invisible to
international visitors.

*Accepted cost:* EN and JP archives are thin on native prose, which is weak SEO.
Mitigated by `hreflang`; these archive pages are not traffic drivers.

### 6.4 Language switcher

Preserves the current page: on `/ja/events/20251211/` the switcher offers
`/en/events/20251211/` and `/zh-tw/events/20251211/`. Because every event exists
in every locale, the switcher needs no "not available" state **for events** —
whether that holds for the standalone pages is open question 7 in §12.

## 7. Legacy URL preservation

Every legacy path survives as a generated stub carrying `<link rel="canonical">`
and a redirect to its new home. Stubs are **generated from a mapping table**, not
hand-written.

Covered: `index.html`, `indexJP/EN.html`, `Conserve*.html`, `Domestic*.html`
(current + 2018–2025), `International*.html` (current + 2019–2024 +
`International2020JP.html`), `About*.html`, `DailyNews.html`, `LeftorRight.html`,
`2020news/Z*.html`.

**Anchors.** The stubs already need an inline script to read `location.hash`;
that script maps `#YYYYMMDD` to the corresponding event page, and
`Domestic.html#recent` to the newest event. This is the one place JavaScript
runs, it runs only on legacy URLs, and its failure mode is landing on the section
listing rather than the exact event.

Anchors were considered as query params and rejected: a static host returns
byte-identical HTML for every value, so scrolling would have to be reimplemented
in JS; it also fragments the CDN cache and creates URLs search engines index as
separate pages with identical content.

## 8. Images

**Derivatives in the repo, originals stay on S3.** The 3.39 GB is not committed;
the full-resolution files remain in the existing bucket as the archive of record.

**[new] — concrete budget.** A one-shot script in `scripts/` fetches each
referenced original from S3 and writes a committed derivative at **longest edge
1600 px, quality 80** into `src/images/`. Estimated ~1,100 files × ~200–250 KB ≈
**220–275 MB**, against the GitHub Pages 1 GB soft limit. Astro then generates
per-breakpoint AVIF/WebP from those committed sources at build time; `dist/` is
not committed.

`image.breakpoints` is trimmed from the default eight to **[640, 960, 1280, 1600]**,
which halves the derivative count and the cold-build time directly.

Rendering rules:

- Explicit `width`/`height` on every image, so nothing shifts on load.
- `loading="lazy"` on everything below the fold; the hero is eager.
- Galleries are lazy by default — a 37-image gallery must not block the page.

**Alt text [new].** The hero takes the event title as its alt. Gallery images are
`alt=""` (decorative) inside a container with an accessible name such as
"活動照片,共 37 張" — 1,100 individually described photographs is not a
deliverable anyone can honestly promise, and inventing descriptions is worse than
declaring them decorative.

*Risk:* committed binaries grow git history permanently. The prep script must be
deterministic so derivatives can be **regenerated** rather than re-committed on
a settings change. Flagged in [§13](#13-risks).

## 9. Visual design

### 9.1 Register

Institutional archive: serif titles (Songti TC / Noto Serif TC), thin rules,
restrained ink-on-paper palette, a single muted accent, photography subordinate
to text. Chosen because 福和會 promotes conservative values, and a traditional
register reads as more credible for that mission.

**[new] — tokens taken from the approved mockups:**

| Token | Value |
|---|---|
| Paper | `#faf9f6` |
| Ink | `#12161c` |
| Accent | `#8c2f24` |
| Rule (strong) | `#d8d4cb` |
| Rule (hairline) | `#e6e2d9` |
| Notice | `#c9b458` on `rgba(201,180,88,.09)` |
| Serif stack | `'Songti TC', 'Noto Serif TC', serif` |
| Sans stack | `'PingFang TC', 'Noto Sans TC', sans-serif` |

Chinese and Japanese resolve to different system faces from the same stack, which
is correct — each locale gets its native rendering. No web fonts are loaded in
the preview build; if the CJK serif proves too inconsistent across platforms,
subsetting Noto Serif TC is a follow-up, not a blocker.

### 9.2 Section listing page

Top to bottom: header → **hero from the newest event** → section label → year
navigation → event cards.

The hero is full-width, drawn from the newest event, and is the one place
photography leads rather than supports: 福和會 is an active organisation, and a
current photograph says the work is ongoing rather than archival. On a year
archive the hero is that year's newest event, so the pattern holds throughout.

### 9.3 Year navigation

**Desktop:** at most **eight slots**. 最新 takes the first; remaining slots are
years, newest first; when the archive has more years than slots the last slot is
labelled **更早** and opens a dropdown of the years it covers. Each tab carries
its event count, so the depth of the archive is visible before clicking in.

國內活動 today renders as:
`最新 (12) · 2025 (14) · 2024 (11) · 2023 (12) · 2022 (10) · 2021 (6) · 2020 (12) · 更早 ▾`
with 2019 and 2018 inside 更早.

更早 rather than a `2019 ~ 2018` range label: the range is a second thing to parse
in a row where everything else is a single token, it changes width as the archive
grows, and it is redundant once opened — the dropdown lists those years anyway.
更早 also translates without reflowing the row (更早 / もっと前 / Earlier).

The current year is labelled 最新 rather than by number, matching both the legacy
structure (`Domestic.html` is the current year, `Domestic2025.html` and earlier
are archives) and the URL shape in §6.2, where the section root *is* the current
year.

**Mobile:** the tab row is replaced by a single dropdown listing **every year
individually** — 最新 down to 2018, nothing collapsed. There is no width pressure
inside a dropdown, so the desktop reason for 更早 does not apply; a vertical list
is cheap to scan and every year stays one tap away.

**The rule precisely:** at most eight slots, counting 最新 **and** counting 更早.
So when 更早 is needed, the visible row is 最新 + six years + 更早, and everything
older collapses. When there are eight or fewer entries in total, all show and
更早 does not appear.

*(Corrected 2026-08-11: an earlier draft said "seven year entries", which
contradicted the worked example in the same section. The example was right.)*

### 9.4 Event listing card

Hero thumbnail · date · photo count · serif title · summary · `更多…` · report links.

Photo count and report links are elevated out of the event page into the listing.

**Cards are deliberately not clickable as a whole.** Link targets are the
**title**, the **thumbnail**, and the explicit **`更多…`** — the prose between them
stays selectable. Visitors must be able to select the title and summary to copy
them, specifically to paste into a translation tool, which is the mechanism §5.4
depends on for untranslated events. A full-card click target would swallow text
selection and quietly undermine that.

**Report links: all of them, no cap, no overflow count.** They are the evidence
that an event drew outside press, and truncating that undersells the
organisation's reach to save a few pixels. Each opens in a new tab with
`rel="noopener noreferrer"`; the legacy site already uses `target="_blank"` here,
so returning visitors see no change.

**No `↗` text arrow.** Its glyph comes from whichever font falls through, which
in a CJK stack is inconsistent and often mis-baselined against Chinese text. The
external indicator is a small inline SVG at reduced opacity, `aria-hidden`,
defined once and reused. New-tab behaviour is announced to screen readers with
visually-hidden text, since an icon conveys nothing to a screen reader either
way.

### 9.5 Event page

Title, date, prose, then the gallery. Where the locale has no translation, the
notice from §5.4 sits above the prose.

**Galleries render entirely from the repo.** There is no user-facing link to the
S3 full-resolution original. Tiles render at a uniform 3:2 crop and **link to the
full-size committed derivative** (~1600px) so nothing is permanently hidden:
Astro's default `fit: 'cover'` discards roughly 28% of a panoramic frame such as
the 1600x765 `20260502_01.jpg`, and without a click-through that cropped tile
would be the only view of the photograph anywhere on the site. The link targets
the repo's own asset, not S3, so it introduces no external dependency. The S3 URL travels with each image as hidden metadata:

```html
<img src="/_astro/20251211_02.abc123_1200w.jpg"
     data-archive="https://www.fratwn.org/images/20251211_02.jpg"
     width="1600" height="1067" loading="lazy" alt="">
```

This keeps the archive findable without making the published site depend on the
bucket — which matters because the production hosting decision is still open
(§2). A stale `data-archive` degrades to a dead string nobody sees, rather than a
broken link a visitor clicks.

The attribute is necessary, not decorative: Astro fingerprints derivative
filenames, so the original `YYYYMMDD_NN.jpg` name — and with it the ability to
derive the S3 URL — is destroyed in the rendered output. Without it there is no
path back from a page to its source photograph.

Intended use: every original for an event is recoverable from that event's page
with `$$('[data-archive]').map(e => e.dataset.archive)`.

## 10. Responsive strategy

**Default: one DOM, restyled by media queries.** Header, hero, listing cards,
galleries, event pages and footer have one source of truth in the DOM; the
breakpoints change arrangement only — flex direction, grid columns, type scale,
whether a thumbnail sits beside the text or above it. Nothing is emitted twice.

This is the actual fix for the legacy problem, which was two problems:

1. **Authoring duplication** — the same content written twice by hand across 40
   pages, with nothing enforcing agreement, drifting invisibly until someone
   resized.
2. **JavaScript-driven layout** — ~50 inline scripts reading `window.innerWidth`
   and reparenting nodes **once, at load**, so rotating a phone or dragging a
   window across the breakpoint did nothing.

A media query has neither property: it is re-evaluated continuously, and there is
one copy of the content to begin with.

**Two exceptions: the site navigation and the year selector.** In both, the
desktop and mobile forms are *different interaction models* — a permanently
visible row versus a control that opens and closes — not one element restyled.
CSS cannot unify them, because bridging them means toggling a `<details>`
element's `open` attribute across a breakpoint, and CSS cannot set or remove
attributes.

For those two only, **both forms are emitted and one is hidden with
`display: none`** — that specifically, so the hidden copy leaves the
accessibility tree rather than being announced twice.

This is not `#PC`/`#mobile` returning. Both forms are generated from the same
year list or nav array in one template, so they cannot disagree — the authoring
duplication is gone even though the output has two copies — and the switch is a
media query, so it survives resize and rotation. The cost is roughly ten links
and four nav items, order of a kilobyte, against a legacy pattern that duplicated
entire pages including their galleries.

*Rejected:* ~15 lines of JavaScript to collapse the two into single markup. It
trades the zero-JS default for a kilobyte and makes navigation the one thing that
breaks without scripting.

*Needs verification before being relied on:* `::details-content` exists in newer
browsers and might allow overriding the UA's hiding of closed `<details>`
content, which would remove the exception entirely. Not assumed here.

## 11. Accessibility and SEO

- `lang` on `<html>` per locale, and `lang="zh-Hant"` on every fallback prose
  block. The legacy site has **no `lang` attribute at all**.
- `hreflang` for all three locales plus `x-default` → `zh-tw`, on every page. The
  legacy site has none — a real gap for a trilingual site.
- One `<h1>` per page; headings nest without skipping.
- Visible focus styles; skip-to-content link.
- Hidden responsive variants use `display: none`, never visually-hidden.
- Per-page Open Graph generated from content, replacing the stale hand-maintained
  tags (`og:url` currently points at `http://`, `og:description` describes a 2025
  event while the hero shows a 2026 forum).
- `sitemap.xml` and `robots.txt` generated — neither exists today.

## 12. Open questions

Carried forward unresolved; none blocks implementation starting.

1. **Elfsight embed** on two pages — keep, replace, or drop. It is the only
   third-party script on the site and would be the only one in the rewrite.
2. **`FRAregulation2020.pdf` — RESOLVED 2026-08-14 by reading the source.** It is
   linked only from About's `#mobile` tree, which drifted and stopped being
   updated in 2021. The `#PC` tree links `FRAregulation2024.pdf` for the same
   button, and that returns 200. The charter is not missing, it is superseded;
   the migrated list takes the desktop tree. See decision 17.
3. **`2020news/Z*.html`** — 8 pages from 2020–2021, orphaned from navigation.
   Proposed default: convert to events under their dates if datable, otherwise a
   flat `/{locale}/archive/news/` index. Needs a decision; decision 4 says
   migrate everything, so they cannot simply be dropped.
4. **Year-archive hero** — assumed to be "that year's newest event". Inferred
   from the rule for section listings, not stated.
5. **About's internal structure — RESOLVED 2026-08-12 by reading the source.**
   The 27 `<p class="title">` blocks are **not** prose and not duplication: they
   are a board roster. Each `<div class="nameblock">` holds a role
   (理事長 / 終身榮譽理事長‧常務理事 / 發起人 / 榮譽常務理事 / 理事 …), a name in
   `<b class="name">`, an optional life-span for deceased members
   (`(1950-2020.9.14)`, rendered with a grey title background), and a list of
   credentials separated by `<br>`.

   *The hybrid split of decision 8 does not apply to the name.* English romanises
   ("Jason Chen", "Tommy Y. Lin"), Japanese keeps the Chinese characters
   (陳彥升). Name, role and credentials are therefore all per-locale prose. Only
   **display order** and **deceased status/dates** are language-neutral.

   Model: a `people` collection mirroring events —
   `src/content/people/<slug>/person.yaml` carrying `order` and optional `died`,
   with `zh-tw.md` / `ja.md` / `en.md` each carrying `name` and `role` in
   frontmatter and the credentials as the body. The About route renders its own
   prose page plus this roster. EN has 23 entries and JP 21 against 繁中's 27, so
   the existing per-locale fallback machinery covers the gap.

   *Sequencing:* the routing shell is built in plan Task 10 as a prose page; the
   roster is populated in Task 15 alongside the rest of the real content.

6. **Locale coverage for the standalone pages.** §6.2 gives `daily-news` and
   `forum` all three locale prefixes, but both exist only in 繁中 today. Either
   they use the §5.4 fallback like events, or they are 繁中-only and the
   switcher must handle a genuinely missing page — the one case §6.4 currently
   claims cannot arise.

*Resolved since the first draft:* eight year slots **include** 最新, so seven
years show before 更早 (§9.3). Galleries render from the repo with the S3 URL as
hidden `data-archive` metadata rather than a visible link (§9.5).

## 13. Risks

| Risk | Mitigation |
|---|---|
| Committed image derivatives bloat git history permanently | Deterministic prep script so derivatives are regenerated, not re-committed |
| Cold builds on a 2-core runner with ~7,700 derivatives | `actions/cache` on `node_modules/.astro`; trimmed breakpoints. CI does **not** preserve this cache by default |
| Astro emits no `.nojekyll` | Actions-based deploy does not run Jekyll, so `_astro/` should serve — **untested against live Pages**. If assets 404, add `.nojekyll` or set `build.assets` |
| ~210 hand-converted entries × 3 locales | Schema validation fails the build on malformed entries; §14 acceptance criteria include a count reconciliation against the audit |
| Build timings extrapolated from synthetic PNGs | Real JPEGs will differ; re-measure after the image prep step |
| `data-archive` URLs go stale if the S3 bucket is reorganised | Degrades to a dead string in an attribute, never a broken link a visitor clicks — this is why §9.5 uses metadata rather than a link |
| Image prep script must fetch ~1,100 originals from S3 | One-shot and resumable; write per-file so a partial run can continue. The audit's 5 dead references (4 comment placeholders, `FRAregulation2020.pdf`) will 403 — expected, not failures |

## 14. Acceptance criteria

1. Every distinct event in the legacy source appears exactly once in the migrated
   content, verified by a generated reconciliation report that a human reviews.

   **The audit's per-page counts cannot be used as the target.** They count
   `<p class="title">` blocks, and the legacy pages contain each event **more
   than once** — the desktop and mobile trees. The duplication is *not* a clean
   factor of two: `Domestic.html` has 12 blocks but 5 real events plus a
   commented-out placeholder; `Domestic2024.html` has 11, an odd number, so some
   events appear once and others twice; `AboutEN.html` has 23 blocks for ~8
   distinct items; `DomesticEN.html` has 4 blocks and no duplication at all.

   The copies have also already drifted — in `Domestic.html` the same event's
   title appears as `…台灣的抉擇」曹興誠講座` at line 95 and
   `…台灣的抉擇」<br>曹興誠講座` at line 373. This is the documented failure mode,
   observed directly.

   Consequences: the true event count is **unknown until the migration runs** and
   is materially lower than the audit's ~210 — plausibly nearer half. The
   migration script (§Task 14/15 of the plan) must deduplicate by event id,
   choose the first occurrence deterministically, **strip HTML comments before
   parsing** (the placeholder blocks are inside `<!--…-->`), and emit a drift
   report listing every event whose copies disagree in text so a human can pick
   the correct one.
2. Every legacy path returns a stub that canonicalises to a live new URL; all 39
   existing anchors resolve to their event page.
3. `npm run build` succeeds with zero content-collection validation errors.
4. No internal `<a href>` bypasses the base-path helper (grep-able check).
5. No image lives in `public/`.
6. Every page emits `lang`, `hreflang` ×3, `x-default`, and per-page OG tags.
7. Repository size after image prep is under 400 MB.
8. Zero JavaScript on all pages except the legacy redirect stubs.
9. Layout is correct on resize and rotation without reload, at 320 px and up.
10. Text in listing cards remains selectable.
11. Every gallery image carries a `data-archive` URL resolving to a real S3
    object, and no page renders a visible link to a full-resolution original.

---

## Review checklist

- [ ] Content model matches decision 8 (directory-per-event refinement accepted?)
- [ ] URL map matches decision 9; no legacy path unaccounted for
- [ ] Translation states match decisions 11 and 12
- [ ] Visual spec matches decision 13 as amended (更早, full link list, no ↗)
- [ ] Responsive strategy matches decision 14
- [ ] Open questions are genuinely open, not decisions made silently
