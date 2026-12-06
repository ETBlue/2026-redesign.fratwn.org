# Decisions log — fratwn.org rewrite

Decisions confirmed during brainstorming, recorded as they were made so they
survive context resets. This is the running record; the full spec follows in
`superpowers/specs/`.

Background and measurements: [`legacy-site-audit.md`](legacy-site-audit.md).

## Confirmed

**1. Goal — re-platform *and* redesign.**
Same content, modern responsive design replacing the fixed 960 px layout and the
JavaScript-driven `#PC` / `#mobile` duplication. A CMS is explicitly **out of
scope for this phase**, but the content model should not foreclose adding one
later.

**2. Design direction — fresh.**
Not a faithful reproduction of the current look. The existing teal accents and
960 px proportions are not constraints. **The logo is kept** (`FRAlogo.png`,
`FRAnameCH.svg`, and the sibling wordmarks) — everything else is open.

**3. Images — optimized derivatives in the repo, originals stay on S3.**
The measured 3.39 GB of originals is not committed. The build carries web-sized
derivatives only; the full-resolution files remain in the existing S3 bucket as
the archive of record. Target: comfortably under 1 GB in-repo (see decision 5).

**4. Content scope — migrate everything.**
All ~210 event entries, all three languages (繁中 / 日本語 / English), every year
archive from 2018 to 2026. No content is left behind on the old site.

**5. Deployment — GitHub Pages first, as a preview.**
The site ships to GitHub Pages so the organisation's owner can review it on a
real URL. The production deployment decision (stay on S3 + CloudFront, or move
to Cloudflare Pages / Netlify) is deferred until after that review.

*Constraints this imposes:* GitHub Pages enforces a **1 GB repository soft limit**
and a **100 GB/month bandwidth** allowance. The image budget in decision 3 must
respect these. Pages also serves from a subpath unless a custom domain is
configured, so internal links must be base-path aware from the start rather than
assuming they sit at the domain root.

**6. Stack — Astro.**
Chosen over Eleventy and Next.js because the two hardest parts of this migration
are the 3.39 GB of unoptimized images and the correctness of ~210 hand-converted
entries across three languages. Astro addresses both directly: build-time image
derivatives via `astro:assets`, and schema-validated content collections that
fail the build on a malformed entry rather than shipping it. Ships no JavaScript
by default, which suits a pure content site.

*Verified 2026-08-11* against a real **Astro 7.2.0** build (not documentation
alone). Requires **Node ≥ 22.12.0**; odd-numbered Node releases are unsupported.

- **`base` path and generated images — works.** With `base: '/myrepo'`, every
  emitted URL is prefixed: `<img src>`, *every* `srcset` entry, `<Picture>`'s
  AVIF and WebP `<source srcset>`, and `getImage().src`. The old base-path bugs
  are Astro 1–2 era and do not reproduce. `dist/` stays flat, which is what
  Pages needs.
- **Gotcha: `public/` images get no base prefix and no optimisation.** A
  `public/` image on a project subpath 404s. Everything image-shaped therefore
  lives in `src/`, not `public/`.
- **Gotcha: internal `<a href>` links are not auto-prefixed either.** Links must
  go through `getRelativeLocaleUrl()` or `import.meta.env.BASE_URL`.
- **Build volume.** Measured: 200 images → 1,400 derivatives in 11.6 s cold;
  0.67 s warm. Extrapolated, ~1,100 images ≈ 7,700 derivatives, ~65 s cold on a
  developer Mac and materially slower on a 2-core CI runner. Derivatives cache
  in `node_modules/.astro`, which CI does **not** preserve by default — the
  deploy workflow needs an `actions/cache` step, or every build is cold. Trimming
  `image.breakpoints` from the default eight cuts the derivative count directly.
- `image.responsiveStyles` defaults to `false` and must be enabled explicitly.

*Unconfirmed:* Astro emits no `.nojekyll`. The Actions-based deploy does not run
Jekyll, so `_astro/` should serve, but this was not tested against live Pages —
if assets 404, add `.nojekyll` or set `build.assets`. Build timings came from
synthetic PNGs; real JPEGs will differ.

**7. Locale routing — path-based (`/ja/…`, `/en/…`), not `?lang=`.**
A search-parameter locale was considered and rejected on technical grounds.
Static hosts (GitHub Pages, S3, CloudFront) serve by path and ignore the query
string, so `/about?lang=ja` and `/about?lang=en` return byte-identical HTML. The
only way to honour `?lang=` is client-side switching, which would have meant:

- JavaScript becomes mandatory, forfeiting Astro's zero-JS default, with a flash
  of the wrong language on slow connections.
- Page weight roughly triples — every visitor downloads all three languages.
- Search engines index one URL per page, so only one language would be indexed,
  and `hreflang` requires distinct URLs to function at all. For an organisation
  doing international outreach in Japanese and English, that is a permanent loss
  of reach.

Astro's built-in i18n supports path-based routing only, so `?lang=` would also
have meant hand-rolling the locale layer.

*Verified 2026-08-11.* Astro's i18n documentation contains no mention of query
strings or `URLSearchParams`; routing is folder-driven, and folder names must
match the configured `locales` exactly. The one non-path option, `domains`,
requires SSR and is unusable on Pages. Google independently lists URL parameters
(`site.com?loc=de`) as **"Not recommended"** for localised sites, and `hreflang`
requires a distinct URL per language to function at all.

*Resolution:* path-based URLs, with a header language switcher that preserves the
current page — visitors get the same click-to-switch experience, while each
language version stays independently linkable, indexable, and shareable.

**8. Content model — hybrid split per event.**
Language-neutral facts are stored once per event: the date, the ordered gallery
list (`YYYYMMDD_NN.jpg`), and external report links. Translated prose lives in a
sibling file per locale — `20251211.zh-tw.md`, `.ja.md`, `.en.md` — carrying
title, subtitle and body only.

Chosen because the data genuinely divides that way. A 37-image gallery list is
identical in all three languages; storing it three times creates three chances
to drift, which is the exact failure mode being removed with the `#PC` /
`#mobile` duplication. A missing locale file simply means that translation does
not exist yet, which matches the current uneven coverage (EN and JP have the
current-year sections and About, almost no year archives). Translators receive
prose files only and cannot disturb image data.

Entries are schema-validated, so a malformed event fails the build rather than
shipping.

**9. URL structure — symmetric locale prefixes.**
All three locales are prefixed: `/zh-tw/`, `/ja/`, `/en/`, with `/` redirecting
to `/zh-tw/`. Sections become `/zh-tw/domestic/`, `/zh-tw/international/`,
`/zh-tw/about/`, `/zh-tw/conservative-values/`; year archives nest as
`/zh-tw/domestic/2019/`.

Chosen over keeping Chinese at the root because a bare `/` is ambiguous between
"the site" and "the Chinese site", which complicates `hreflang` and `x-default`,
and because it would give Chinese pages a different URL shape from the other two
— a special case the language switcher and the redirect map would both carry.
Accepted cost: one redirect hop on the homepage.

Every legacy path (`Domestic.html`, `DomesticEN.html`, `Domestic2019.html`,
`About.html`, `DailyNews.html`, `LeftorRight.html`, `2020news/Z*.html`, …)
survives as a generated stub carrying a canonical link to its new home. The
stubs are generated from a mapping table, not hand-written.

**10. Events are individual pages; year pages become listings.**
Each event gets its own URL — `/zh-tw/events/20251211/`, `/ja/events/20251211/`
— mapping 1:1 onto the per-event content files from decision 8. Year and section
pages become listings: hero thumbnail plus excerpt per event, linking through.

This replaces the `#YYYYMMDD` anchor scheme rather than reproducing it. Today
only 39 of ~210 entries carry an `id`, so most are unlinkable; as pages, all of
them are addressable. Browsing a year drops from over a gigabyte
(`Domestic2025.html`, 334 thumbnails) to a few hundred KB, with galleries loaded
only by visitors who open an event. Each event also gets its own title and
Open Graph data, so a shared link previews as that event.

*Anchors were considered as URL search params and rejected.* A fragment is
resolved in the browser — never sent to the server, native scrolling, position
restored on back/forward. A query param is sent to the server, but a static host
returns byte-identical HTML for every value, so scrolling would have to be
reimplemented in JavaScript; it also fragments the CDN cache and creates URLs
that search engines can index as separate pages with identical content. Same
failure mode as `?lang=` (decision 7).

*Legacy anchor handling:* the redirect stubs already need an inline script to
read `location.hash`; that script maps `#YYYYMMDD` to the corresponding event
page. `Domestic.html#recent` maps to the newest event.

*Accepted cost:* visitors who scrolled a whole year in one page now click into
events. The listing view is judged the better trade, given that the current
scroll costs a gigabyte.

**11. Untranslated events — symmetric pages with a 繁中 prose fallback.**
Every event has a page in all three locales. The language-neutral data from
decision 8 — date, gallery, external links — renders identically everywhere,
because it exists regardless of translation. Where a locale's prose file is
missing, the page shows the 繁中 prose wrapped in `<div lang="zh-Hant">`, under a
notice naming the gap and linking to the Chinese page. Listings show every event
in every locale, falling back to the Chinese title.

The `lang` attribute is load-bearing, not decoration: it is what makes Chrome and
Safari offer to translate that block, and what stops a screen reader pronouncing
Chinese with an English voice. It is what makes "the visitor can translate it
themselves" actually true.

Rejected: hiding untranslated events from EN and JP, which would leave those
archives nearly empty — a handful of entries against ~150 — so an international
visitor would see an organisation with almost no history, and 2018–2024 would be
invisible to them. Also rejected: sending the visitor to the Chinese page, which
throws them out of their locale with no way back and makes the language
switcher's notion of "the current page" ambiguous.

*Accepted cost:* EN and JP archive pages are thin on native prose, which is weak
SEO. Mitigated by `hreflang`, and these archive pages are not traffic drivers.

Three states exist per event per locale, and the renderer keys off them:
file absent → fallback as above; `translation: ai` → translated prose under an
"AI-generated, not yet reviewed" notice; `translation: human` → translated prose,
no notice.

**12. AI translations — deferred, not designed out.**
The `translation: ai` state is supported by the schema and the renderer from day
one, but **no AI translations are generated in this phase**. Adding them later
means writing files: the build, the URLs and the renderer do not change.

Deferred rather than adopted because the deferral is free and the risk is not
ours to accept. The material is political advocacy — defence policy,
cross-strait security, citizen diplomacy — and a subtly shifted translation is
published under 福和會's name, where it can be quoted back at them. The
"not yet reviewed" label helps but does not transfer that risk. Per decision 5
the owner has not yet seen the preview, so has had no opportunity to accept the
trade; the better sequence is to hand over a working site and ask.

Also noted: Google's spam policy names *"translated by an automated tool without
human review or curation before publishing"* as scaled content abuse, though the
stated test is primary purpose and added value rather than automation itself, so
a genuine event archive is not the pattern being targeted. A moderate risk, not
a disqualifying one — it did not decide this on its own.

Because the frontmatter records the distinction permanently, AI drafts can later
be upgraded to reviewed translations one event at a time, with no bulk migration.

**13. Visual direction — institutional archive, with a civic listing layer.**
Typography, palette and overall register follow the "檔案 / institutional archive"
direction: serif titles (Songti TC / Noto Serif TC), thin rules, restrained
ink-on-paper palette, a single muted accent, photography present but subordinate
to text. Chosen over the photo-led and card-grid alternatives because 福和會
promotes conservative values, and a traditional register reads as more credible
for that mission.

Two elements are taken from the civic direction and grafted on:

*Year navigation.* A horizontal tab row at the top of each section listing. The
current year is labelled **最新 / Recent** rather than by number — matching the
legacy structure, where `Domestic.html` holds the current year and
`Domestic2025.html` and earlier are archives, and matching decision 9's URL
shape, where the section root `/zh-tw/domestic/` *is* the current year and older
years nest as `/zh-tw/domestic/2019/`. **Each tab carries its event count** —
最新 (12), 2025 (14), 2024 (11) — so the depth of the archive is visible before
clicking into it.

*Event listing card.* The archive card — hero thumbnail, date, serif title,
summary — with two fields elevated out of the event page into the listing: the
**photo count** and the **external report links**. A "more…" affordance makes it
explicit that the card opens a fuller page.

**Cards are deliberately not clickable as a whole.** Visitors must be able to
select the title and summary text — to copy it, and specifically to paste it into
a translation tool, which is the mechanism decision 11 depends on for
untranslated events. A full-card click target would swallow text selection and
quietly undermine that. The link targets are therefore the title, the thumbnail,
and the explicit "more…" link; the prose between them stays selectable.

*Hero image.* Section listing pages open with a full-width hero drawn from the
**newest event**, borrowed from the photo-led direction. Rationale: 福和會 is an
active organisation, and a current photograph at the top conveys that the work is
ongoing rather than archival — the one place where photography leads rather than
supports. On a year archive the hero is that year's newest event, so the pattern
holds throughout (this generalisation is an inference, not something the user
stated — confirm if it matters).

*Year tabs at width.* The row holds at most **eight slots** on desktop. 最新 takes
the first. When the archive has more years than the remaining slots, the last
slot is labelled **更早** and opens a dropdown of the years it covers. For 國內活動
today that renders as 最新 · 2025 · 2024 · 2023 · 2022 · 2021 · 2020 · 更早, with
2019 and 2018 inside 更早. Each section gains a year annually, so 更早 absorbs the
growth and the row never wraps.

更早 rather than a `2019 ~ 2018` range label: the range is a second thing to read
and parse in a row whose other entries are single tokens, it changes width as the
archive grows, and it is redundant once opened — the dropdown lists those years
anyway. 更早 is also the same word in all three locales' mental model
(更早 / もっと前 / Earlier), so it translates without reflowing the row.

On **mobile the tab row is replaced by a single dropdown**, which lists **every
year individually** — 最新, then each year down to 2018, nothing collapsed. There
is no width pressure inside a dropdown, so the desktop reason for 更早 does not
apply; a vertical list is cheap to scan and every year stays one tap away.

*Confirmed 2026-08-11:* the eight slots count **both** 最新 and 更早. So when 更早
is needed the visible row is 最新 + **six years** + 更早, exactly as the worked
example above shows; with eight or fewer entries in total, all show and 更早 does
not appear.

*Report links.* **All links show in the listing card** — no cap, no overflow
count. They are the evidence that an event was covered by outside press, and
truncating that undersells the organisation's reach for a few pixels. Every one
opens in a new tab with `rel="noopener noreferrer"`, since all are external; the
legacy site already uses `target="_blank"` for these, so the behaviour is
unchanged for returning visitors.

No **↗ text arrow**. Its glyph comes from whichever font falls through, which for
CJK stacks is inconsistent and often mis-baselined next to Chinese text. If an
external-link indicator is wanted it is a small inline SVG at reduced opacity,
`aria-hidden`, defined once and reused. New-tab behaviour is announced to screen
readers with visually-hidden text rather than by the icon, since an icon conveys
nothing to a screen reader either way.

**14. Responsive strategy — one DOM and media queries, with two named exceptions.**
The default and overwhelming majority case is **a single markup tree restyled by
CSS**: the header, the hero, listing cards, galleries, event pages and the footer
all have one source of truth in the DOM, and the breakpoints change arrangement
only — flex direction, grid columns, type scale, whether a thumbnail sits beside
the text or above it. No element is emitted twice.

This is the actual fix for the legacy problem, and it is worth being precise
about what that problem was, because it was two problems:

1. *Authoring duplication.* `#PC` and `#mobile` held the same content written out
   twice, by hand, on 40 pages. Nothing enforced agreement, so they drifted, and
   the drift was invisible until someone resized the window.
2. *JavaScript-driven layout.* ~50 inline scripts read `window.innerWidth` and
   reparented nodes — **once, at load**. Rotating a phone or dragging a window
   across the breakpoint did nothing, because nothing re-ran.

A media query has neither property: it is re-evaluated continuously by the
browser, and there is only one copy of the content to begin with.

*The two exceptions* are the site navigation and the year selector. In both, the
desktop and mobile forms are **different interaction models** — a permanently
visible row of links versus a disclosure control that opens and closes — not one
element restyled. CSS cannot unify them, because bridging them means toggling a
`<details>` element's `open` attribute across a breakpoint and CSS cannot set or
remove attributes. (`::details-content` now exists, but relying on it to override
the UA's hiding of closed content is not uniformly safe across the browsers this
audience uses; that would need verification before being depended on.)

For those two, **both forms are emitted and one is hidden with `display: none`** —
`display: none` specifically, so the hidden copy leaves the accessibility tree
rather than being read out twice.

This is not a return to `#PC` / `#mobile`. Both forms are generated from the same
year list or the same nav array in one template, so they cannot disagree — the
authoring duplication is gone even though there are two copies in the output. And
the switch is a media query, so it responds to resize and rotation. The cost is
bytes: roughly ten links and four nav items, on the order of a kilobyte, against
a legacy pattern that duplicated entire pages including their galleries.

*Rejected:* ~15 lines of JavaScript to collapse those two into single markup.
It buys back a kilobyte at the price of the zero-JS default from decision 6, and
makes the navigation the one part of the site that fails without scripting.
Revisitable later; not worth it for the preview build.

**15. Galleries render from the repo; S3 originals are metadata, not links.**
Refines decision 3. What a visitor sees and can click is the committed web-sized
derivative — there is no user-facing link to the full-resolution original. The S3
URL travels with each image as **hidden metadata**: a `data-archive` attribute on
the `<img>`, present in the markup, never rendered.

Chosen so the archive stays findable without becoming a dependency. A visible
link would have meant the published site stops working correctly if the bucket is
ever retired or reorganised — and that hosting decision is explicitly still open
per decision 5. As metadata, a stale URL degrades to a dead string in an attribute
nobody sees, rather than a broken link a visitor clicks.

The attribute is necessary rather than merely convenient: Astro fingerprints
derivative filenames (`20251211_02.abc123_1200w.jpg`), so the original filename —
and with it the `YYYYMMDD_NN.jpg` convention that makes the S3 URL derivable — is
**destroyed in the rendered output**. Without the attribute there is no path back
from a page to its source photograph.

Practical consequence for the owner: every original for an event is recoverable
from that event's page in one devtools expression —
`$$('[data-archive]').map(e => e.dataset.archive)`. That is the intended use.

## Open

- **The FAO photo of the Codex Alimentarius Commission.** Raised 2026-09-21,
  Task 3b. Written up as Q1 in [`open-questions.md`](open-questions.md), which
  is the list the owner works from; kept here in one line so this log is not
  silent about it.

  In short: `https://www.fao.org/typo3temp/pics/6b3db05a23.jpg` is FAO's own
  material with no licence statement on the file. It illustrates the word CODEX
  in three 萊豬 statements — 2020-11-10, 2020-12-07 and 2020-12-29 — and it is
  the only picture on this site that a visitor's browser loads from another
  organisation.

  For now it stays a link to FAO, which is what the old site does; the only
  change is `http://` to `https://`, because the old URL redirects anyway. The
  owner will discuss it with 福和會 and then either copy it in with a credit, as
  the two Wikimedia pictures now are, or drop it.

  Every earlier open item is resolved: the Elfsight embed by decision 23, the
  image derivative budget by the measurements in
  [`migration-report.md`](migration-report.md) (161 MB of derivatives, well
  inside the limit).

*Resolved and moved into Confirmed:* content authoring format (8), URL structure
and legacy-URL preservation (9, superseded by 22), anchor strategy (10),
untranslated-event behaviour (11), AI translation deferral (12), visual direction
(13), responsive strategy (14), fate of `FRAregulation2020.pdf` (17), the
`2020news/Z*.html` pages (21), the Elfsight embed (23).

## Notes carried forward

- No forms exist anywhere on the current site — nothing to migrate there.
- ~~One third-party embed (Elfsight) on two pages; its fate is undecided.~~ —
  resolved by decision 23: replaced with a plain link in 關於本會.
- ~~`FRAregulation2020.pdf` is linked from the About page but returns 403~~ —
  resolved by decision 17: only the drifted `#mobile` tree links it, and the
  desktop tree's `FRAregulation2024.pdf` supersedes it at 200.
- 226 photos over 6 MB account for 70 % of the 3.39 GB payload; handling those
  alone reclaims 2.4 GB.

## Where we are

Process: the `superpowers:brainstorming` skill, invoked 2026-08-10. Its
hard gate is still in force — **no code, no scaffolding, no implementation skill
until a design has been presented and the user has approved it.** The only skill
to invoke afterwards is `writing-plans`.

Checklist state:

1. Explore project context — done.
2. Ask clarifying questions — done.
3. Propose approaches — done (decisions 8–14).
4. Present design and get approval — **done, approved 2026-08-11.**
5. **Complete.** Spec approved 2026-08-11; implementation plan written to
   [`superpowers/plans/2026-08-11-fratwn-rewrite.md`](superpowers/plans/2026-08-11-fratwn-rewrite.md)
   (16 tasks). Brainstorming is finished; the gate is lifted.

   Spec written to
   [`superpowers/specs/2026-08-11-fratwn-rewrite-design.md`](superpowers/specs/2026-08-11-fratwn-rewrite-design.md)
   and self-reviewed. **Awaiting the user review gate.**

The self-review added four items to the spec's Open list that the decisions log
had not surfaced: About's 27 `<p class="title">` blocks (modelled as prose, may
need a schema), locale coverage for `daily-news` / `forum` (繁中-only today),
whether gallery images link to the S3 full-resolution originals, and the
`2020news/Z*.html` orphans. None changes the architecture.

Repository state: `/Users/etblue/Code/GitHub/fratwn` is **not yet a git repo**
— `git init` was deliberately deferred until the design is approved. Nothing has
been scaffolded. What exists is the `legacy/` snapshot and this `docs/` folder.

Next step: checklist item 4 — present the design as a whole for approval, section
by section. All content and visual proposals are settled (decisions 8–13); the
three items still under Open are scoping details, not blockers.

A visual companion server is running for this session, with mockups persisted in
`.superpowers/brainstorm/`. **That directory must go in `.gitignore` at
`git init`.**

---

## 16. 十分鐘知天下 is migrated as an index, deep-linking to the live legacy site

> **Superseded by decision 19 on 2026-09-20.** The cost estimate below is wrong:
> the day pages carry no photos of their own. The archive is migrated in full.

**2026-08-14, owner decision.**

The daily-news archive is 2,088 dated pages spanning 2020-11 to 2026-08-10,
each ~10 KB with about 13 images. None of them, and none of the five yearly
index pages that list them, were captured in the `legacy/` snapshot — only the
top-level `DailyNews.html` was. They are all live and return 200.

Migrating them in full would roughly double the repository's image budget for a
section that is a daily link feed rather than the organisation's own record of
its work. The events archive is the thing worth owning; this is a reading list.

**Decision:** reproduce the *index* — all 2,088 dated entries, grouped by year —
and deep-link each one to `https://www.fratwn.org/…`. Nothing is copied in.

Rejected: **(a) migrate everything** — faithful, but the cost is concentrated
entirely in content nobody navigates by. **(c) treat it as a living feed starting
at cutover** — cheapest, but silently discards a six-year archive that the old
site does present as an archive.

**Consequence, and the reason this is a decision rather than an implementation
detail:** the new site now depends on `www.fratwn.org` continuing to serve those
paths. If that origin is ever retired or the domain is repointed at this rewrite,
2,088 links break at once. `LEGACY_ORIGIN` is a single constant in the extractor
so the decision can be reversed, but reversing it means actually fetching the
pages — the decision should be revisited *before* any DNS change, not after.

The five yearly index files have been fetched and committed into `legacy/`, so
the extraction is reproducible offline even though its link targets are not.

## 17. About's publications come from the desktop tree, and are deep-linked

> **Amended by decision 18 on 2026-09-20.** Which sixteen PDFs, and why the
> desktop tree wins, still holds. The deep-linking does not: the files are copied
> into this repository, because the origin is being shut down.

**2026-08-14.**

The legacy About page shows sixteen PDFs — the charter, the magazine's issues,
and a booklet per forum — as a row of buttons in its header. They exist on that
page and nowhere else on the site. The extract the new About page was migrated
from had had every `href` stripped, so the list arrived as sixteen dead labels
and was dropped; this restores it as a section at the foot of the page.

**Which sixteen.** `#PC` and `#mobile` disagree, exactly as decision 14 predicts:
the mobile tree stops in 2021 with ten entries, and two of those ten point
somewhere else. **The desktop tree is authoritative** — it is current, it is
longer, and every one of its sixteen returns 200, checked. Concretely:

- Mobile's `FRAregulation2020.pdf` **403s**; desktop's `FRAregulation2024.pdf` is
  a later charter and returns 200. **This closes the open question about that
  file**: nothing was lost and there is nothing for the owner to restore — the
  only page still pointing at the 403 is a mobile layout that stopped being
  updated. Recorded here because the Open list carried it as a possible content
  loss for three days.
- Mobile's `20210425manual.pdf` and desktop's `20210425.pdf` both resolve; the
  desktop spelling is kept for consistency with the other fifteen.

**Where they point.** At `https://www.fratwn.org/images/…`, under decision 16's
precedent — nothing is copied in, and `LEGACY_ORIGIN` remains one constant. It
has moved to `src/lib/site-config.mjs`, since the site build now needs it too and
importing an extractor into a component would drag `linkedom` into the build;
`scripts/extract-opinions.mjs` re-exports it, so nothing else changed.

**All three locales get the list**, with Chinese titles under `lang="zh-Hant"`,
following the 十分鐘知天下 treatment: `AboutEN.html` and `AboutJP.html` have no
publications section at all, so there is no translation to fall back to, and
withholding the charter would leave those pages a roster and nothing else.

Rejected: **(a) put it in `src/content/pages/about/*.md`** — the obvious home,
but Markdown cannot give an external link `target="_blank"`, `rel`, and the ↗ the
rest of the site uses without sixteen copies of raw HTML, cannot reference
`LEGACY_ORIGIN`, and would need the list written into all three locale files,
which is the drift this rewrite exists to remove. **(b) a content collection with
a schema and an extractor**, as opinions and daily-news have — sixteen entries of
two string fields, from a frozen snapshot, is not worth a pipeline. What it did
need from that pattern is the *test*: `tests/publications.test.ts` diffs the list
against `legacy/About.html` so a mistyped filename fails the suite rather than
404ing in production, where nothing else would catch it.

Left alone: the `3ttt.net` link. It is not a sponsor credit — it hangs off
常務監事 黃海富's credential line ("銘豐節能系統有限公司負責人"), which is already
migrated as prose in all three locales, and it is the only employer on the roster
the old page linked at all.

## 18. The old site is shut down, so the redesign must own every file

**2026-09-20, owner decision.**

The contact at 福和會 approved the redesign from a screenshot. They asked for one
thing: **every piece of content must be findable in the redesign.** URLs and
layout details are not their concern. Real feedback comes after launch.

At launch the redesign **replaces the old site on `www.fratwn.org`**, and the old
files go away. There is no second hostname. So every link the redesign still
points at `www.fratwn.org` becomes a dead link on launch day.

That reverses the basis of decisions 16 and 17, which both chose to deep-link
instead of copying. Those decisions were correct while the old origin was
expected to stay up. It is not.

Consequence: a content coverage test, `tests/coverage.test.ts`, now guards the
requirement. It compares the old site's content against the redesign's and lists
what is missing. Its report, `docs/coverage-report.md`, also counts links to
`www.fratwn.org`. That count must reach zero before launch.

## 19. 十分鐘知天下 is migrated in full — decision 16 was costed wrongly

**2026-09-20.** **This reverses decision 16.**

Decision 16 rejected migrating the 2,088 day pages because each has "about 13
images" and copying them would "roughly double the repository's image budget".

That was measured wrongly. The images on a day page are shared page furniture:
`FRAlogo.png`, `FRAnameCH.svg`, `DailyNews1.jpg`, four region banners, two social
icons. Checked on `2020news/20201231`, `2021news/20211215`, `2023news/20230301`,
`2024news/20240815` and `20260810` — the same list every time. **No day page
carries a photo of its own.**

The archive is text: 10–25 KB of HTML per page, so 20–40 MB in total. That is
affordable, and decision 18 makes it necessary.

The raw HTML is snapshotted into `legacy/daily/` and committed, like the rest of
`legacy/`. Once the origin is gone, that snapshot is the only source the
extraction can be re-run from.

## 20. The day pages are restructured — 焦點 becomes a flag, not a copy

**2026-09-20, owner decision.**

Each old day page shows 焦點 (about four highlights), then 分區 (every item,
grouped by country). The 焦點 items are copies of 分區 items, so the same
sentence appears twice on one screen. The owner named this as the reason to
change the layout.

New model: one record per news item — `region`, `text`, `href`, `focus`. The page
renders the list once and marks the highlights in place. A 焦點 entry that
matches no regional item becomes its own item and is counted in the migration
report, so nothing is dropped silently.

## 21. The 8 `2020news/Z*.html` statements are copied in

**2026-09-20, owner decision.** Closes the open item from the 2026-08-11 spec's
§12.3.

They are not orphans, as that spec assumed. `Conserve.html` links to all eight
from its 保守觀點 list, and the redesign already shows their titles — pointing at
the old origin.

They are the organisation's own statements and opinion pieces, so under decision
18 they must live here. They become articles, not events: an article is one piece
of writing, an event is something 福和會 did.

Rejected: converting them to events, which was the 2026-08-11 spec's proposed
default.

## 22. URLs use the date plus an English slug, in all three languages

**2026-09-21, owner decision.**

> **The slug rule below still holds. The paths in the example are out of date:**
> decision 31 of 2026-09-25 nested the 保守價值 section, so a day page is now
> `/zh-tw/conservative-values/daily-news/2026-08-10/` and a statement is
> `/zh-tw/conservative-values/articles/{date-slug}/`. Event URLs are unchanged.

```
/zh-tw/events/2026-05-02-7th-anniversary/
/ja/events/2026-05-02-7th-anniversary/
/en/events/2026-05-02-7th-anniversary/
/zh-tw/daily-news/2026-08-10/          # a day page has no title
```

**Why English, even in the Chinese URL.** A Chinese slug is percent-encoded the
moment anyone copies the link into a chat app, and `%E7%A6%8F%E5%92%8C…` is
unreadable to every reader, Chinese included. The owner weighed this and chose
readability when copying and pasting.

**Why one slug for three languages.** The language switcher keeps the path and
swaps only the locale prefix. A per-language slug would break that and would give
one event three identities.

The slug lives in `event.yaml` beside `date`, because it is language-neutral. The
directory name stays `YYYYMMDD`: that is the identity, and the migration, the
alias map and the image filenames all depend on it.

Most events have no English title, so the slugs are machine-translated from the
Chinese titles and then **reviewed by the owner in one table before anything is
committed**. After that they are frozen in the content files.

Only the real old-site URLs get redirects. The date-only form
(`/zh-tw/events/2026-05-02/`) is not kept as an alias, because it was never
published.

## 23. The quiz page is renamed, and the gallery loses its originals

**2026-09-21, owner decisions.**

**The quiz page.** `forum/` holds 你是左派還是右派？大測驗, a self-test about left
and right politics. Calling it 左右大論壇 was a migration error: **左右大論壇 is a
different thing** — an event series 福和會 ran in 2025, with three sessions in
`Domestic2025.html` and `Domestic.html` and a booklet each in the publications
list. The old site gave the page no text label at all; `Conserve.html` links to
it with `LeftorRight.svg`, alt text `Left or Right?`.

It becomes `/{locale}/left-or-right/`, labelled 左右大測驗 / 左右診断テスト /
Left or Right?. `LeftorRight.html` redirects there.

**The gallery originals.** Every gallery links its photos to the 3.39 GB of
camera originals on the old bucket, through `data-archive`. Those cannot be
copied into the repository, and under decision 18 the bucket goes away. The links
are removed. Galleries keep the 1600 px derivatives already committed in
`src/images/`, which is what the pages display anyway.

**A warning that belongs to the NPO, not to this repository:** those 3.39 GB of
originals exist only on that bucket. If it is shut down without a backup, the
originals are gone. The website will not be affected — it has its own copies —
but their photo archive would be. This is in `docs/launch-checklist.md` and must
be said to them before any DNS change.

**The X feed.** The Elfsight embed on the English home page is replaced by a
plain link to the X account, moved to 關於本會 in all three languages, so the
three home pages stay identical. The account's last post is 8 months old, so a
live feed box would only make the site look abandoned. This closes the last Open
item from 2026-08-11. No third-party script ships.

> **Narrowed by decision 25, same day.** The link does not go in 關於本會. Both
> social links go in the footer instead. Everything else above still holds: a
> plain link, no embed, no third-party script.

## 24. The footer carries the contact block and the donation account

**2026-09-21, owner decision.**

37 of the 39 legacy pages end with the same five lines. The redesign had none of
them — its footer held only the organisation's name. For a charity the donation
account is not a detail: it is how a reader gives money.

The block goes in the footer of **every** page, in all three locales:

```
聯絡電話：(02) 2716-6180
服務信箱：fratwn2018@gmail.com
聯絡地址：105403 台北市南京東路三段346號3樓
捐款帳號：台灣企銀南京東路分行 金融機構代碼 050-0902　帳號 090-12-095195
社團法人福和會
```

The phone is a `tel:` link and the e-mail a `mailto:` link. The `tel:` href is
always the international form `+886227166180`, because a number with a leading 0
does not dial from abroad; the printed form stays each locale's own.

**Each locale keeps its own wording**, taken from its own legacy footer —
`legacy/index.html`, `legacy/indexJP.html`, `legacy/indexEN.html`. Nothing here
is newly translated.

| | zh-tw | ja | en |
|---|---|---|---|
| Labels | 聯絡電話 服務信箱 聯絡地址 捐款帳號 | 電話番号 メール アドレス 寄付口座 | Tel e-mail Address Account |
| Phone | (02) 2716-6180 | +886-2-2716-6180 | +886-2-2716-6180 |
| Address | Chinese | Chinese, `lang="zh-Hant"` | the postal English form |
| Bank | 台灣企銀南京東路分行 | 台湾企業銀行南京東路支店 | Taiwan Business Bank Nan King East Road Branch |

**The numbers are never translated:** the postcode, the street number, the bank
code `050-0902` and the account `090-12-095195` are the same characters
everywhere, and so is the account holder 社團法人福和會.

**The Japanese address is not taken from the old site.** `legacy/indexJP.html`
writes 台北市南京東路セクション4 346号3階 — "section 4", where the address is
南京東路三段, section 3. It is wrong. Inventing a replacement is not this
repository's job, so the ja footer shows the Chinese address under
`lang="zh-Hant"`, the way an untranslated event is shown. **Ask the contact for
a correct Japanese address**, or leave it Chinese.

**Size.** The footer ships on 8,647 built pages, so it loads no web font, no
icon set and no script. It is about 1.1 KB of markup.

## 25. Both social links go in the footer, not in 關於本會

**2026-09-21, owner decision. This narrows decision 23.**

Decision 23 said the X link would sit in 關於本會 beside the publications. It
does not. Both accounts go in the footer, in all three locales:

- Facebook — `https://www.facebook.com/FansOfFormosaRepublicanAssociation`
- X — `https://x.com/FRA_Taiwan`

The old site already linked both from its footer: Facebook from
`legacy/index.html` and `legacy/indexJP.html`, X from `legacy/indexEN.html`. The
footer is where a reader looks for them, and it puts both accounts on every page
instead of on one.

They are plain text links, labelled `Facebook` and `X`. No logo image, no icon
font, no feed widget and no third-party script — the same reasoning as decision
24's size rule.

## 26. The last four URLs are settled, and 福和會's own English wins

**2026-09-21, owner decisions. This closes questions Q2 and Q3.**

Decision 22 froze an English slug into every dated page's URL. Four of the 62
were left empty on purpose, because their English was a guess. All four are now
answered, so every page has a slug and none is served at its date alone.

**The three people's names.** A person's name belongs to that person, so none of
these was guessed. 福和會 supplied all three.

| Chinese | English | In the URL |
|---|---|---|
| 李席舟 | Robert Hsi-Chou Lee | `2020-10-29-memorial-for-elder-robert-lee` |
| 林逸民 | Yi-Min Lin | `2023-08-01-yi-min-lin-book-launch` |
| 曾聖光 | Jonathan Tseng | `2022-12-25-memorial-concert-for-jonathan-tseng` |

李席舟's is the short form 福和會's own English pages use, "Elder Robert Lee".

**曾聖光 has two names, and only one fits a URL.** He is **Sincyang Diway** in
Amis and Jonathan Tseng in English. The owner chose the English name for the
address. The Amis name is written down here and in
[`slug-review.md`](slug-review.md) so it is not lost.

**"Confluence" is not a typo.** 福和會's 2022 青年國安論壇 is titled "FRA 2022
Youth National Security **Confluence**" in its own `en.md`. That looked like a
mistake for "Conference", so the URL was held. It is not a mistake:
`DomesticEN2020.html` on the old site calls the 2020 健保國是論壇 "FRA 2020
Healthcare National **Confluence**". The word is how 福和會 translates 國是論壇,
across years. Their own English is used:
`2022-01-15-youth-national-security-confluence`.

**A gap this uncovered.** `DomesticEN2020.html` is not in `legacy/`. **There are
21 pages of the old site that the snapshot never captured**, and this is one of
them. They carry 福和會's own English for content that the redesign currently
shows only in Chinese.

*Closed by decision 27, later the same day.* The sweep found 23, not 21, and the
work uncovered a parser fault that had lost 8 Chinese events as well.

## 27. The snapshot was short by 23 pages, and the coverage test could not see it

**2026-09-21. This closes the gap decision 26 opened.**

Decision 26 recorded that `DomesticEN2020.html` is live and was never in
`legacy/`, and that 21 such pages exist. A sweep of the live site found **23**.

### What the sweep found

`scripts/sweep-legacy.mjs` requested 299 paths. 68 returned 200. 23 of those 68
were not in `legacy/`.

| Pages | Count |
|---|---:|
| `DomesticEN2018` … `DomesticEN2021` | 4 |
| `DomesticJP2018` … `DomesticJP2021` | 4 |
| `International2019EN` … `International2025EN` | 7 |
| `International2019JP`, `International2021JP` … `International2025JP` | 6 |
| `International2025.html` — a **Chinese** year archive | 1 |
| `DailyNews2025.html` — a second index of the 365 days of 2025 | 1 |

The last two were not in the list of 21. `International2025.html` holds 2 events,
both of which `International.html` also holds, so no event was lost there.
`DailyNews2025.html` lists the same 365 dates `DailyNews.html` lists, so no day
page was lost either. Both are saved anyway, because decision 18 says the
redesign must own every file.

### Why a crawl alone did not find them

Nothing on the old site links to most of these pages. The language switcher on a
year archive points at the current-year page in the other language, not at that
year. So the sweep also guesses names: every combination of section, locale and
year, in **both** orders, because the two sections disagree. Domestic writes
`DomesticEN2020.html`; International writes `International2020EN.html`.

### Two more things the fetch uncovered

**The parser read only half the site's markup.** The old site writes an event two
ways. The newer pages wrap it in a `<div>`. The 2018–2021 pages do not wrap it at
all: the title, the article and the photos are siblings, and a `lightseagreen`
rule is the only boundary. `parseEvents()` read wrappers only, so it lost 24
translated write-ups **and 8 Chinese events**. Reading both shapes recovered all
of them, and the event count went from 54 to 56 (6 of the 8 were duplicate copies
that merge into an event already present).

**The coverage test could not have caught this.**
`scripts/build-coverage-inventory.mjs` counted the old site with the same
`parseEvents()` that wrote the new one. Both sides of the diff were short by the
same 8 events, so the report said "nothing missing" and kept saying it. Two
changes fix that:

1. The inventory now calls the migration's own `buildCorpus()` instead of
   repeating a copy of its rules.
2. A new coverage kind, `translation`, counts one item per event per locale the
   old site wrote it in — 56 `zh-tw`, 32 `en`, 31 `ja`, 119 in total. A lost
   translation is now a missing item. Before, the translated pages were listed
   as "not content" and nothing counted them at all.

### Result

| | Before | After |
|---|---:|---:|
| HTML pages in the web root of the snapshot | 37 | 60 |
| Events | 54 | 56 |
| Events with English prose | 6 | 32 |
| Events with Japanese prose | 6 | 31 |

The two new events, 2019-02-27 CPAC 2019 and 2019-08-31 J-CPAC 2019, take their
slugs from 福和會's own English on `International2019EN.html`, `cpac` and
`j-cpac`, following decision 26.

## 28. The last links to the old site are gone

**2026-09-21. This finishes what decision 18 started.**

Decision 18 said every link to `www.fratwn.org` has to go, because the old site
is replaced on the same domain and those links die on launch day. They are gone
now. `docs/coverage-report.md` counts **0**, and the built site in `dist/`
contains the string `www.fratwn.org` in **0 files**.

### What was removed, and what replaced it

| What linked the old site | How many | What it is now |
|---|---:|---|
| `data-archive` on every gallery photo | 2,499 attributes, on 168 pages — 56 events in 3 locales | Removed. The gallery shows the 1600 px copies in `src/images/`. |
| `href` in `src/content/daily-news/archive.yaml` | 2,088 | Removed. The archive holds dates only. Each date links to a day page in this site. |
| `LEGACY_ORIGIN` in `src/lib/site-config.mjs` | 1 constant | Deleted. Nothing imported it any more. |

Each removal follows a decision already written down: the day pages are here
because of decision 19, the 8 statements because of decision 21, and the gallery
originals are dropped because of decision 23.

**The 16 publication PDFs are here too.** Decision 17 deep-linked them; decision
18 reversed the basis for that. `scripts/fetch-publications.mjs` copied the files
into `src/assets/publications/`, and `src/lib/publications.ts` returns the URL
this site serves. No decision had recorded that result until now.

### One URL stays, and it is not a link

`ARCHIVE_BASE` in `src/lib/site-config.mjs` still holds
`https://www.fratwn.org/images`. Its only reader is
`scripts/prepare-images.mjs`, which fetches an original and writes the 1600 px
copy. **No page imports it**, so no page can break when the bucket is shut down.
It stays while the bucket is alive, so a derivative can be rebuilt. It goes with
the bucket.

`scripts/build-coverage-inventory.mjs` still finds that URL and still prints it,
under a short list named `NOT_A_LINK` with the reason. It is left out of the
count but never hidden, so an old-origin link added to `src/` later is still
counted.

### The gallery tile keeps its link

Only the link to the camera original was removed. Each tile still links to its
own 1600 px copy inside this repository. That link exists because a tile is
cropped to 640×427, so without it a panoramic photo has no uncropped view
anywhere on the site.

### The warning for 福和會

The 3.39 GB of camera originals exist only on that bucket. **福和會 must take
their own backup before the DNS change.** The website does not need them, so
nothing here will break, but their photo archive would be gone for good. The
full note is [`open-questions.md` Q4](open-questions.md), which is the item with
a deadline.

## 29. One heading rule for the six tabbed pages

**2026-09-22. Owner decision, after looking at the Task 10b screenshots.**

Two things were wrong, and they were the same thing seen twice.

**The section's name was printed three times.** 關於本會 printed it as an 11 px
eyebrow above the tab strip. The header already marks 關於本會 as the current
section, the breadcrumb already names it, and the strip's `aria-label` already
carries it for a screen reader. 保守價值 never printed the eyebrow at all, so the
same construct looked like two different ones.

**The page titles came in three sizes.** The three 關於本會 tabs looked like
three unrelated page types:

| Page | Its title before | Its title now |
|---|---|---|
| 關於本會 (大事紀) | 大事紀, a 20 px prose `h2` from the markdown | 大事紀, 26 px `h1` |
| 福和會成員 | 福和會成員, an 11 px `h2` (`.roster-heading`) | 福和會成員, 26 px `h1` |
| 出版品 | 出版品, an 11 px `h2` (`.publications-heading`) | 出版品, 26 px `h1` |
| 保守價值 | 保守價值, 26 px `h1` | unchanged |
| 左右大測驗 | 你是左派還是右派？大測驗, 26 px `h1` | unchanged |
| 十分鐘知天下 | 十分鐘知天下, 26 px `h1` | unchanged |

### The rule

1. No section name above the tab strip. The strip is the first thing under the
   header, or under the breadcrumb where there is one.
2. Every tabbed page names itself once, below the strip, as one `h1` at 26 px,
   weight 600, ink colour — the size `.event h1` and `.day-date` already use.
3. The name is read from the tab table (`src/lib/about-tabs.ts`), so a tab and
   the heading it opens cannot disagree.

### What that changed in the code

- `.section-label` is no longer used above a tab strip. It stays what it always
  was on a section listing and a year archive: 國內活動, 十分鐘知天下 2024.
- `.roster-heading` and `.publications-heading` are gone. Both components now
  render `h1.page-title`, a new rule in `src/styles/base.css` holding the same
  26 px/600 as `.event h1`.
- The `## 大事紀` heading came out of the three `src/content/pages/about/*.md`
  files. The words did not leave the page — they are its `h1` now.
- `about/` keeps `關於本會 — 福和會` as its `<title>`. It is the section's
  landing page and the `About.html` legacy stub lands on it.

### What did not change

The tab strip, the accent band under the current tab, the breadcrumb, and the
year pages of 十分鐘知天下 (`/daily-news/2024/`), which are year archives and
keep `.section-label` like the event year archives do.

One `h1` per page still holds; `tests/slogan.test.ts` and
`tests/about-tabs.test.ts` both check it.

## 30. 保守價值 gets a hero, and its first tab is renamed 保守觀點

**2026-09-23. Owner decisions. This narrows decision 29 for one section.**

Two things were wrong on the 保守價值 pages.

**The section's name was a tab label.** The first tab read 保守價值, which is the
name of the whole section — the header says it, the breadcrumb says it, and the
tab strip's `aria-label` says it. The tab said it a fourth time, and it told a
reader nothing about the page it opens. That page is the list of 福和會's
published opinion pieces.

**A navigation link sat inside a list of opinions.** The first card of the
zh-tw list was 福和會「十分鐘知天下」每日國際新聞集錦, pointing at `DailyNews.html`.
十分鐘知天下 is a tab of this section now, so the same page was both a tab of the
strip and a card in the list below it.

### The decisions

1. **A shared hero for the section.** It holds the section's name 保守價值, the
   slogan, and the six value bullets (以穩健的方式…, 尊重個人權利…, and the rest).
   It shows above the tab strip.

2. **On the three tab pages only** — 保守觀點, 左右大測驗, 十分鐘知天下. Not on the
   十分鐘知天下 year pages, and not on the 2,087 day pages. A reader who opened
   one day's news must not have to scroll past the section's slogan to reach it.

3. **The first tab is renamed 保守觀點.** Its URL does not move: it stays
   `/{locale}/conservative-values/`, and `Conserve.html` still redirects there.
   Only the label and the page's title change.

4. **The 十分鐘知天下 card leaves the 保守觀點 list.** It is navigation, not an
   opinion, and the section's own tab links that page from every page of the
   section.

### The labels

福和會's own words, taken from the legacy pages, not translated here:

| Locale | Label | Source |
|---|---|---|
| zh-tw | 保守觀點 | `legacy/Conserve.html`, `div.comming` over the list |
| ja | 保守観点 | `legacy/ConserveJP.html`, `div.comming` over the list |
| en | FRA Points of View | `legacy/ConserveEN.html`, `p.comming` over the list |

These are the same three strings `OpinionList.astro` already printed as the
list's own heading, so nothing new was invented.

### What that changed in the code

- `src/components/ValuesHero.astro` is new. `src/pages/[locale]/[page].astro`
  renders it above the strip on the three tab routes it builds, and nowhere
  else. The day and year pages are built by
  `src/pages/[locale]/daily-news/[entry].astro`, which does not render it.
- `src/lib/value-points.ts` is new and holds the six bullets as data, the way
  `src/lib/slogan.ts` holds the slogan. They came out of
  `src/content/pages/conservative-values/{zh-tw,ja}.md`. They are **not** parsed
  back out of the rendered Markdown: the hero is on three pages and the Markdown
  is on one.
- `VALUES_TAB_LABEL.values` in `src/lib/values-tabs.ts` is 保守觀點 /
  保守観点 / FRA Points of View. The page reads both its `<title>` and its `h1`
  from that table, the way the 大事紀 heading is read from `about-tabs.ts`, so a
  tab and the heading it opens cannot disagree. The front-matter titles of the
  three Markdown files stay what the legacy pages were called; the coverage
  report prints them and the page no longer reads them.
- `OpinionList.astro` lost its own `h2`. 保守觀點 is the page's name now, so the
  `h1` says it and the list carries an `aria-label` instead. `.opinions-heading`
  is gone from `src/styles/base.css`.
- `scripts/extract-opinions.mjs` drops the navigation card when it writes the
  YAML. zh-tw goes from 309 cards to 308; ja and en never carried one, so they
  stay at 59 and 57. The list is 424 cards in total.

### Nothing here is a heading

> **Superseded for the slogan headline by the amendment of 2026-09-25 below.**
> The headline is the landing page's `h1` now. Everything else in this section
> still holds: the six bullets, the four values and the bridge lines are still
> `<li>` and `<p>`, and there is still exactly one `h1` per page.

The hero sits above the page's own `h1`. Its name, its slogan headline and its
six bullets are all `<p>` or `<li>` — a heading there would open an outline
above the title of the page below it, and then claim a section that the `h1`
immediately re-opens. The name is set at label size, the same 11 px tracked
accent the rest of the site uses over a block, for two reasons: the header and
the breadcrumb already announce the section, and in Chinese the slogan
headline's own accent phrase **is** 保守價值, so two copies at title size, one
line apart, would read as a mistake.

One `h1` per page still holds, and `tests/slogan.test.ts` checks it on all three
tabs.

### The coverage gate

Dropping a card makes the built side 424 against the old site's 425, so the
coverage test would fail. It is not weakened and the number is not quietly
lowered. The card is held as a named exception in `KNOWN_LOSSES` in
`scripts/build-coverage-inventory.mjs`, with the reason written next to it: it
is a navigation link, the section's tab carries it now, and the page it points
at is itself fully covered — all 2,087 of its day pages are `day-index` items.
`tests/coverage.test.ts` pins the exception list key by key, so it still fails
if the list grows.

### What did not change

The URL, the `Conserve.html` redirect, the header, the breadcrumb (首頁 › 保守價值
› …), the tab strip itself, the accent band under the current tab, and the
全球保守政黨與組織 prose, which stays on the 保守觀點 page above the list.

### What the owner was asked about

**English has no six bullets.** `legacy/ConserveEN.html` never had that list —
the English page carries a Barry Goldwater quotation instead. Writing six
English lines would be inventing copy for 福和會, the same reason the English
slogan has no four-value row. **Answered on 2026-09-24: the quotation goes into
the hero.** See the amendment below.

**The page's `<title>` changed as well as its `h1`.** `conservative-values/` is
titled `保守觀點 — 福和會` now. `about/` keeps its section name as its `<title>`
under decision 29, so this is the opposite choice for a page in the same
position. **Answered on 2026-09-24: keep it as built.** The page is the opinion
list and its title should say so.

**The English tab strip wraps to two rows below 360 px.** `FRA Points of View`
is longer than the `Values` it replaced. At 360 px and above the three tabs fit
on one row; at 320 px they run onto two, where the accent band stays attached to
its own link — the case `.tab-strip`'s 360 px floor was written for.

### Amendment, 2026-09-24: the English hero carries the Goldwater quotation

**Owner decision.** All three languages should have a hero of similar weight.
English has no six bullets and none will be invented, so the quotation takes
their place.

The hero has one slot under the slogan. What fills it depends on the language:

| Locale | The slot holds |
|---|---|
| zh-tw | the six value bullets |
| ja | the six value bullets |
| en | the Barry Goldwater quotation and its source link |

No locale has both, and every locale has one. `tests/values-tabs.test.ts` checks
that.

- `VALUE_QUOTE` in `src/lib/value-points.ts` holds the quotation, beside
  `VALUE_POINTS`. It is data for the same reason the bullets are: the hero is on
  three pages, a Markdown file is on one, and reading the words back out of
  rendered Markdown would print them twice on the page that owns the file.
- `src/content/pages/conservative-values/en.md` holds only its front matter now,
  the same as `ja.md`.
- The quotation shows on all three English tabs, because the hero is shared:
  `en/conservative-values/`, `en/left-or-right/`, `en/daily-news/`.
- Markup is `<figure>` → `<blockquote>` → `<figcaption>`. The attribution is
  about the quotation, so it sits outside the `<blockquote>`, and a
  `<figcaption>` is not a heading — the hero still says nothing at heading
  level, and every page still has exactly one `h1`.
- The source link to britannica.com is unchanged and still works. It is off-site,
  so it takes the treatment every off-site link on this site takes: a new tab,
  `rel="noopener noreferrer"`, and the ↗ of `ExternalIcon.astro`.

**Weight.** The block is 880 bytes of HTML and it now ships on three pages
instead of one. Across the English site that is about 2 KB more, uncompressed,
before gzip. The six CSS rules add 421 bytes to the one stylesheet every page
already shares. No image, no script, no font.

**One tidy-up that came with it.** Two prose files now hold nothing but front
matter — `conservative-values/ja.md` and `conservative-values/en.md`. An empty
`<div class="event-body">` is valid, but it still carries its 18 px margin, so
those two pages printed an `h1`, then a gap, then the opinion list.
`src/pages/[locale]/[page].astro` skips the div when the Markdown body is empty.
Every page that has prose is byte-for-byte unchanged.

### Amendment, 2026-09-25: the slogan headline is the landing page's `h1`

> **Superseded the same day by decision 32.** The slogan moved to 關於本會, where
> the legacy site had it, so it is not on the 保守價值 landing page at all any
> more and cannot be its `h1`. That page has 保守價值 as its `h1` again, at
> `.page-title` size. The headline is a `<p>` again, which is what decision 30
> made it and for the reason decision 30 gave: a real page title sits near it.
> This amendment is kept here because its reasoning is still the record of why
> 保守價值 is printed twice in that corner and not three times.

**Owner decision.** Three copies of 保守價值 sat in the top-left corner of the
Chinese landing page:

1. the site header's current nav item, 保守價值
2. the page's `h1`, 保守價值
3. the slogan's accent phrase, in 保守價值 並非守舊

Two is enough. The third is the one that says something, so the separate `h1`
went and **the slogan line became the `h1`.** The page now opens:

```
保守價值 並非守舊          ← the h1
穩健  務實  傳承  發展
台灣與全球保守價值的聯繫橋樑
— the six value bullets —
全球保守政黨與組織
…prose…
[ 保守觀點 | 左右大測驗 | 十分鐘知天下 ]
…the 424-card list…
```

**Why the earlier reasoning no longer applies.** Decision 30 made the headline a
`<p>` so it would not compete with the page title one line above it. That title
is gone. Nothing is left for the headline to compete with, and a page needs an
`h1`. The block was an `h1` before decision 30 as well, when it opened the home
page; it stopped being one because it moved onto a page that had a title of its
own, and it has that job back on one page.

**All three locales, same structure.** The slogan is the `h1` in Japanese and
English too, so the three landing pages do not diverge.

| Locale | The `h1` reads |
|---|---|
| zh-tw | 保守價值 並非守舊 |
| ja | 保守的な価値は時代遅れではありません |
| en | Conservative Value is Right! Conservatism is the Foundation of Social Stability and Continuity |

**The size is 22 px, not 19 px and not 26 px.** 22 px is what the block had on
the home page. 19 px came with decision 30, when a separate 26 px `h1` sat 3 px
away and the two would have read as competing headings; that `h1` is gone, so
the size goes back. It stops short of `.page-title`'s 26 px on purpose: every
other page title on this site is a name — 大事紀, 十分鐘知天下, one day's date —
and this one is a sentence whose English half is 62 characters. At 26 px that
half would be 19 px and would fill a phone screen. At 22 px it is 16 px, the
body size. The accent/ink split is unchanged, and it is what keeps the English
readable.

**One typographic fix.** `text-wrap: pretty` on the headline. The Japanese
sentence is 24 characters and at 360 px the plain wrap left the last ん alone on
the second line. `text-wrap: balance` was tried and is worse: it evens the lines
by breaking inside 時代, a word, where `pretty` only pulls the tail back to
ませ|ん. A browser with neither property wraps as before.

**What did not change.** The `<title>` of `conservative-values/` is still
`保守觀點 — 福和會` (owner decision, 2026-09-24, restated today). The other two
tab pages keep their own `h1` — 你是左派還是右派？大測驗 and 十分鐘知天下 — and
their built HTML is byte-for-byte identical apart from the stylesheet's hash.

**One `h1` per page, enforced twice.** `tests/slogan.test.ts` checks the count
and now also checks which of the two openings each page uses.
`src/components/ValuesHero.astro` throws at build time if the landing page is
given a `heading` or if either other page is not: those are the two ways to get
a page with two `h1`s or none, and both would otherwise render without
complaint.

## 31. Every 保守價值 page introduces itself, and the section's URLs nest

**2026-09-25. Owner decisions. This narrows decisions 29 and 30, and reverses the
"the paths do not nest" ruling of spec §10.2.**

Two changes, recorded together because they are one idea: the section stops
repeating itself, and its addresses say where its pages sit.

### Part 1 — each tab page gets its own hero

Decision 30 gave 保守價值 one hero and showed it on all three tab pages. So every
page of the section opened by naming the section, printing its slogan and listing
its six value bullets — and then the next page did it again. The site header marks
保守價值 as the current section, and the breadcrumb names it. That is three
statements of the same fact before a reader reaches the page.

**The hero is per page now, and it holds that page's own `h1`.** The page order on
all three is: site header → breadcrumb → hero → tab strip → the page's main
content, starting immediately.

| Page | Its hero holds | Below the strip |
|---|---|---|
| 保守觀點, the section landing | the slogan as the `h1`, the six value bullets (English: the Goldwater quotation), and the 全球保守政黨與組織 paragraphs, which moved up from the body | the 424-card opinion list |
| 左右大測驗 | the `h1` 你是左派還是右派？大測驗, the introduction, and the whole 什麼是左膠? section — everything above `## 測驗開始` | the quiz, from `## 測驗開始` down |
| 十分鐘知天下 | the `h1` 十分鐘知天下, the `DailyNews1.jpg` banner, and the line 十分鐘知天下，每天十分鐘，洞悉國際脈動。 | the year archive |

**The section's introduction is on the first page only.** A section introduces
itself once.

> **Amended the same day.** This part first gave the landing page 保守價值 as its
> `h1`, with the slogan under it. The owner then counted 保守價值 three times in
> the corner of that page and asked for two, so the separate `h1` went and the
> slogan line became the `h1`. See the amendment of 2026-09-25 under decision
> 30. The rest of this part is unchanged.

### What that changed in the code

- `src/components/ValuesHero.astro` takes a `tab`, a `heading` and the page's
  prose through a slot. It prints the `h1`, then the section's introduction on the
  first page only, then the banner on 十分鐘知天下, then the prose.
- `.values-hero-name` is gone from `src/components/ValuesHero.astro` and from
  `src/styles/base.css`. The 11 px label printed 保守價值 directly above a title
  that said the same four characters.
- **The `h1` of `conservative-values/` is the slogan, not 保守觀點.** Its
  `<title>` stays `保守觀點 — 福和會` (owner decision, 2026-09-24). The page opens
  the section; the browser tab says which of the section's pages it is. 保守觀點
  is still the opinion list's accessible name, through the `aria-label` it has
  carried since decision 30.
- `src/lib/prose-split.ts` is new. 左右大測驗 is one Markdown file printed in two
  places, and this is the cut: `splitAtHeading()` finds the `## 測驗開始` heading in
  the rendered HTML by the id that same render generated, and returns the two
  halves. **It throws if that heading is missing, renamed or doubled**, naming the
  file, the heading it wanted and the headings the file has. The two wrong answers
  — everything in the hero, everything below the strip — both build a page that
  looks plausible, so a silent cut is the one outcome that had to be impossible.
  `tests/prose-split.test.ts` pins every failure case, and it pins that the two
  halves joined are the whole file again.
- The file is **not** split on disk. One file is what the writer edits, what the
  coverage report counts as one `page-prose` item, and what the ja and en pages
  fall back to. The cut runs on the entry that was actually resolved, so it works
  on the fallback as well; the test runs it in all three locales.
- `src/content/pages/daily-news/zh-tw.md` no longer holds
  `![…](../../../images/DailyNews1.jpg)`. The hero loads that image itself, so it
  is shown once. Its alt text is the Chinese the Markdown carried, in all three
  locales: the picture is a banner of Chinese type and the archive it opens is
  Traditional Chinese only.
- `src/lib/value-points.ts` still holds the bullets and the quotation as data,
  although they are on one page again. The hero composes that page in a fixed
  order — `h1`, slogan, these lines, then the prose — and prose arrives as one
  block; and the English slot is a quotation with an off-site link, which needs
  the site's own new-tab and ↗ treatment.

### What did not change

The tab strip, the accent band under the current tab, the tab labels, the
breadcrumb, the `<title>` of any page, and the rule that 關於本會 prints its page
title *below* its strip (decision 29). The two sections order their pages
differently on purpose: 保守價值 has a hero, 關於本會 does not.

One `h1` per page still holds. `tests/slogan.test.ts` checks it, and now also
checks that the `h1` is inside the hero and above the strip.

### Part 2 — the section's URLs nest

保守價值 was the one section of the four whose pages did not all live under its own
path. 關於本會 has nested since it was built — `about/roster/`,
`about/publications/` — and 保守價值 had three kinds of page at the top level.
They nest now, so an address says which section a page is in.

| Was | Is |
|---|---|
| `/{locale}/conservative-values/` | unchanged — the section landing |
| `/{locale}/left-or-right/` | `/{locale}/conservative-values/left-or-right/` |
| `/{locale}/daily-news/` | `/{locale}/conservative-values/daily-news/` |
| `/{locale}/daily-news/{YYYY}/` | `/{locale}/conservative-values/daily-news/{YYYY}/` |
| `/{locale}/daily-news/{YYYY-MM-DD}/` | `/{locale}/conservative-values/daily-news/{YYYY-MM-DD}/` |
| `/{locale}/articles/{date-slug}/` | `/{locale}/conservative-values/articles/{date-slug}/` |

That is about 6,300 of the 6,544 built pages.

**Why it was refused before, and why the reason is gone.** Spec §10.2 said
nesting would buy nothing a reader notices and would cost a second round of
redirects. The second round cost nothing: the top-level paths were never
published outside this preview, so nobody holds a link to one, and **no redirect
was written for them.** The redirects that matter are the old site's, and they
did not have to be touched at all — see below.

### The old site's redirects still land

| Old site URL | Lands on |
|---|---|
| `Conserve.html`, `ConserveJP.html`, `ConserveEN.html` | the section landing, per locale |
| `LeftorRight.html` | `zh-tw/conservative-values/left-or-right/` |
| `DailyNews.html` | `zh-tw/conservative-values/daily-news/` |
| `DailyNews2020.html` … `DailyNews2025.html` | that year under the archive |
| `{YYYYMMDD}.html`, `{YYYY}news/{YYYYMMDD}.html` | that day under the archive |
| `2020news/Z{YYYYMMDD}.html` | that statement under `conservative-values/articles/` |

All 2,156 entries still resolve, and 2,155 of them were re-pointed without one
literal being edited in `src/lib/legacy-map.ts`. Every target there is built by
`dayPath()`, `yearPath()`, `articlePath()` or `VALUES_TAB_PATH`, so moving the
paths moved the redirects with them. Only the two hand-written entries —
`DailyNews.html` and `LeftorRight.html` — changed, and they now read their target
from those same tables instead of spelling it out.

### What that changed in the code

- `VALUES_SECTION_PATH` is new in `src/lib/values-tabs.ts`: `conservative-values/`,
  the one place the section's own path is written. `VALUES_TAB_PATH`,
  `DAILY_NEWS_PATH` and `articlePath()` are all built from it.
- The three route files moved to match their URLs:
  `src/pages/[locale]/conservative-values/daily-news/[entry].astro` and
  `.../conservative-values/articles/[slug].astro`.
- `src/pages/[locale]/[page].astro` became `[...page].astro`, a rest route,
  because two of the four paths it builds now contain a slash. It carries a
  small table of `{ url path, Markdown directory }`: those two were the same
  string until today, and the table is what stops them being assumed equal
  again. The content directories under `src/content/pages/` did **not** move.
- `SECTION_PATHS` in `src/lib/site-nav.ts` is empty. It existed to tell the
  header that `daily-news/`, `left-or-right/` and `articles/` were inside
  保守價值; every path of the section starts with `conservative-values/` now, so
  the header's own segment-boundary prefix rule finds them. The mechanism stays
  for a section that one day needs it.
- `PAGE_SOURCES` in `scripts/build-coverage-inventory.mjs` was **not** changed,
  and that is correct: its `page` field is the directory under
  `src/content/pages/`, not the URL. A comment now says so, because the two were
  the same string until today.
- `daily-news-index.json` and `article-index.json` were not changed either.
  The first holds the **old site's** paths, which do not move; the second holds
  dates and slugs, not paths.
- The sitemap, `robots.txt`, the canonical link and the `hreflang` alternates
  are all derived from the path each route hands the layout, so all 6,544
  entries moved by themselves.

### What did not change

The page count (6,544), the coverage numbers (`day-index` 2087/2088, `opinion`
424/425), the tab labels, the breadcrumb wording, the `<title>` of any page, and
every URL outside this section.

### The redirects that were deliberately not added

None for `/{locale}/daily-news/…`, `/{locale}/left-or-right/` or
`/{locale}/articles/…`. Those addresses were only ever served by this preview
build. Writing about 6,300 redirect stubs for links nobody has would add roughly
6,300 files to `dist/` and would tell a search engine that a page it has never
seen has moved.

## 32. The slogan goes back to 關於本會, and 保守價值 gets its name back

**2026-09-25. Owner decisions. This reverses the part of decisions 30 and 31
that put the slogan on 保守價值, and undoes the amendment of 2026-09-25 to
decision 30.**

The slogan block — 保守價值 並非守舊, the four values, the bridge line — was never
on the old site's 保守價值 page. It opened 關於本會. It is back there.

### The evidence from the old site

The slogan is artwork, `images/FRAslogan{,JP,EN}.svg`, and this is where it sits:

| Legacy file | Line | What is there |
|---|---|---|
| `legacy/About.html` | 46 | `<img src="images/FRAslogan.svg">`, above everything |
| `legacy/About.html` | 400 | the 大事紀 block starts |
| `legacy/AboutJP.html` | 42 | `<img src="images/FRAsloganJP.svg">` |
| `legacy/AboutEN.html` | 52 | `<img src="images/FRAsloganEN.svg">` |
| `legacy/Conserve.html` | 11 | the file name, in an `og:image` meta tag only |
| `legacy/ConserveJP.html` | 12 | the same, `og:image` only |
| `legacy/ConserveEN.html` | 12 | the same, `og:image` only |

So on About the slogan is a picture on the page, above 大事紀. On Conserve it is
a social-sharing image and nothing more — no Conserve page ever showed it to a
reader. Decision 30 put it on 保守價值 anyway. This corrects that.

### The decisions

1. **The slogan shows on all three 關於本會 tabs** — 大事紀, 福和會成員, 出版品 —
   above the tab strip, the way the artwork sat above the whole legacy About
   page. The page order on all three is:

   ```
   site header → breadcrumb → slogan → tab strip → the page's h1 → content
   ```

2. **It is not the `h1` there.** Each tab keeps its own title below the strip, so
   the slogan headline is a `<p>` again. That is what decision 30 made it, for
   the reason decision 30 gave: a heading above a page's real title opens an
   outline that the title then re-opens one line later.

3. **`/conservative-values/` has 保守價值 as its `h1` again**, at
   `.page-title`'s 26 px, above the six value bullets. Its hero holds: the `h1`
   保守價值, the six bullets (English: the Goldwater quotation), then the
   全球保守政黨與組織 prose.

4. **The organisation's name joins the slogan block.** See below — the Chinese
   artwork carries it and the transcription had left it out. Amended on
   2026-09-27: Japanese and English get a name line too, from the footer's
   wording, because their artwork carries none.

### The amendment of 2026-09-25 to decision 30 is undone

That amendment made the slogan headline the landing page's `h1`, because 保守價值
was printed three times in the top-left corner of the Chinese page: the header's
current nav item, the page's `h1`, and the slogan's own accent phrase in
保守價值 並非守舊.

The count is two again, and by the other route. The slogan has left the page, so
the accent phrase is gone from it, and the `h1` comes back. The owner's rule —
two, not three — still holds.

**The amendment is not deleted from this file.** It is marked superseded in
place, under decision 30, because it records why that corner says 保守價值 twice
and not three times, which is still the reason the page is shaped the way it is.

### What that changed in the code

- `src/components/Slogan.astro` renders `<p class="slogan-headline">` instead of
  `<h1>`. Its three call sites are `src/pages/[locale]/[...page].astro` (the
  大事紀 route), `src/pages/[locale]/about/roster.astro` and
  `src/pages/[locale]/about/publications.astro`, each printing it directly above
  its `<TabStrip>`.
- `src/components/ValuesHero.astro` no longer imports or renders `Slogan`, and
  `heading` is **required** on all three pages instead of refused on the landing
  page. The build-time guard changed with it: it used to throw when the landing
  page was given a heading, and it now throws when any of the three has none or
  an empty one. That is the one way left to build a 保守價值 page with no `h1`.
- `src/pages/[locale]/[...page].astro` passes `VALUES_SECTION_LABEL[locale]` as
  the landing page's heading — 保守價值 / 保守的価値 / Values — read from the
  section's own label so the header, the breadcrumb and the title cannot
  disagree.
- `.slogan` in `src/styles/base.css` carries the gutter and the 42 em measure
  itself now. It sat inside `.values-hero`, which supplied both; it sits directly
  in `<main>` on the About pages.
- `.slogan-headline` goes back to **19 px**. 22 px was right while it was an
  `h1` with nothing near it. A 26 px page title sits one strip away again, which
  is the case decision 30 chose 19 px for. `text-wrap: pretty` stays — it is what
  keeps the Japanese headline from leaving its last ん alone at 360 px.

### What did not change

The `<title>` of any page. `conservative-values/` is still `保守觀點 — 福和會`
(owner decision, 2026-09-24) and `about/` is still `關於本會 — 福和會`. The tab
strips, the tab labels, the breadcrumbs, the six value bullets, the Goldwater
quotation, the URLs of decision 31, and the page count (6,544).

One `h1` per page still holds, on all 6,544. `tests/slogan.test.ts` now pins
three things: the slogan is on the nine 關於本會 pages and on no other page of the
site, its headline is a `<p>` and not a heading, and the order on the page is
slogan, then strip, then `h1`.

### The name line, and what the artwork actually says

The slogan text was transcribed from three SVGs whose type is converted to
outlines, so nobody could proofread it by reading the file. All three were
fetched from the live site and rendered on 2026-09-25, and the words were read
off the picture.

**The transcription in `src/lib/slogan.ts` was correct in all three locales.**
Every headline, every value word and every bridge line matches, down to the 樑 of
聯繫橋樑. Nothing was changed.

One thing was missing, and the artwork has it in one language only:

| Locale | The name, in the artwork | Where it sits |
|---|---|---|
| zh-tw | **福和會**, set as type, three characters stacked vertically in teal | left of the bridge panel, under the four values |
| ja | none — the **FRA globe logo mark** fills that slot | left of the bridge panel |
| en | none — the same **FRA globe logo mark** | left of the bridge panel |

The Chinese line was added straight away. Japanese and English were left empty
until the owner chose their wording two days later — see the amendment below.

`FRA` on the globe is a logo mark, not a line of copy — the site already ships
that mark, as `SiteHeader.astro`'s logo image.

It prints as the first line of `.slogan-bridge`, above the bridge line and below
the rule, at the site's 11 px tracked accent size. In the artwork 福和會 stands to
the *left* of the teal bridge panel, level with it; one column of text puts it
first instead. It is a signature on that claim, not a further claim, which is why
it is set at label size and not at the bridge line's 13 px.

### Amendment, 2026-09-27: Japanese and English get a name line too

**Owner decision.** The three blocks should match. The site should name the
organisation the same way in each language, and one block out of three ending
with a name looked like an oversight rather than a choice.

| Locale | Name line | Where the words come from |
|---|---|---|
| zh-tw | 福和會 | the artwork, `FRAslogan.svg` |
| ja | 福和会 | `NAME` in `src/components/SiteFooter.astro` |
| en | FRA Taiwan | `NAME` in `src/components/SiteFooter.astro` |

**Say this plainly, because it is the one place in this section where the site
says something the artwork does not.** `FRAsloganJP.svg` and `FRAsloganEN.svg`
carry no name in type, in any language. They put the FRA globe logo mark in that
slot. The Japanese and English lines above are therefore **not** transcription.
They are the owner's choice of wording, and the wording he chose is the one the
footer already prints, which came from each locale's own legacy footer. So they
are 福和會's own words about itself — just not the words in this picture.

**If 福和會 ever gives its own Japanese or English wording for this line, this is
the line to change**: `name` in `src/lib/slogan.ts`, not the footer. The two
tables stay separate on purpose, and Chinese is the proof that they are not the
same record: the footer signs off with the registered 社團法人福和會, while the
slogan keeps the artwork's shorter 福和會.

`name` stays **optional** in the type although all three locales now fill it. A
locale added later may have none, and `Slogan.astro` omits the line rather than
printing an empty one — the same shape `values` has for the missing English
four-value row.

**One spacing change came with it.** `.slogan-name` gained 4 px below. English
follows the name with *two* bridge lines where the others have one, and without
that gap the name read as the first of three lines rather than as a signature
over the pair.

**What the tests pin.** `tests/slogan.test.ts` keeps the test that says which
locales have a name — a name that goes missing from one locale renders perfectly
and is invisible to anyone who does not read all three languages. It now checks
three things: each locale's exact string; that the ja and en strings still equal
the footer's, read out of `SiteFooter.astro` itself, so the two cannot drift
apart; and that zh-tw does **not** equal the footer's, so nobody "fixes" it to
社團法人福和會. A fourth test pins that `name` is still optional in the type.
