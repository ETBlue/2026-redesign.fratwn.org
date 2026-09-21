# Design spec — finish the redesign, own every piece of content

**Status:** awaiting review
**Date:** 2026-09-20
**Supersedes:** decision 16 (十分鐘知天下 stays on the legacy origin) and the
`2020news/Z*.html` item in the 2026-08-11 spec's §12 Open questions.
**Derived from:** the owner's brief of 2026-09-20, recorded in §2.

---

## 1. Goal

The contact at 福和會 approved the redesign from a screenshot. Their only
requirement: **every piece of content on the old site must be findable in the
redesign, with that look.** URLs and layout details are not their concern.

At launch the redesign **replaces the old site on `www.fratwn.org`**, and the old
files go away. So "findable" means: served by this repository. Anything the
redesign links back to `www.fratwn.org` for today becomes a dead link on launch
day.

This spec closes that gap and finishes the UI.

## 2. What the owner decided on 2026-09-20

These answers drive everything below. They are recorded here because most of
them reverse or narrow an earlier decision.

| Question | Answer |
|---|---|
| What did the contact approve? | The look and feel only, from a screenshot. Real feedback comes after launch. |
| Does the old site keep running? | **No.** The redesign replaces it on the same domain. No second hostname. |
| The 8 `2020news/Z*.html` statement pages | Copy them in as article pages. |
| The Elfsight X feed on the English home page | Replace with a plain link to the X account, and move it to 關於本會 in **all three languages**, so the three home pages stay identical. |
| The quiz page and 十分鐘知天下 navigation | A subnav under 保守價值, same tab pattern as 關於本會. |
| 十分鐘知天下 layout | Rework it. The 焦點 section repeats items that also appear in 分區, so the same text shows twice in one view. |
| The 3.39 GB of original event photos | Drop the "see the original" links. The NPO is told, in writing, to keep their own backup before the bucket is shut. |
| URLs | Move every dated page to a readable `date + English slug` URL. Old URLs redirect. See §9. |
| The `forum/` page | Rename it. It is a quiz, not a forum, and 左右大論壇 is the name of a different thing — a real event series. See §10.1. |

## 3. What is measured, not assumed

Three measurements taken on 2026-09-20 change earlier decisions.

**The day pages carry no photos.** A day page loads about 10 images, and all of
them are shared page furniture: `FRAlogo.png`, `FRAnameCH.svg`, `DailyNews1.jpg`,
the four region banners, and two social icons. Sampled across
`2020news/20201231`, `2021news/20211215`, `2023news/20230301`,
`2024news/20240815` and `20260810` — the same list every time, no per-day image.

This is the fact decision 16 got wrong. It rejected migration because the
archive would "roughly double the repository's image budget". There is no image
budget to double. The archive is text: 10–25 KB of HTML per page, about
2,088 pages, so 20–40 MB before extraction and less after.

**The day-page format drifts by year.** `2020news/20201231` has 焦點 and no 分區
section. `2021news/20211215` has both but no external links. `2023news/20230301`
has one external link. `2024news/20240815` has 39. The extractor must treat 分區
and links as optional, not assume the 2026 shape.

**The 16 publication PDFs total 76.3 MB**, the largest 14.3 MB
(`20240907.pdf`). `FRAregulation2020.pdf` still 403s, as decision 17 recorded;
it is superseded by `FRAregulation2024.pdf` and is not migrated.

## 4. Scope

**In**

1. A content coverage test that proves nothing from the old site is missing.
2. 十分鐘知天下: all ~2,088 day pages copied in, with a new page structure.
3. The 16 publication PDFs copied into the repository.
4. The 8 `2020news/Z*.html` statements copied in as article pages.
5. The X account link, in 關於本會, in all three locales.
6. 左右大測驗 and 十分鐘知天下 reachable from a subnav under 保守價值.
7. Galleries: the full-resolution links removed.
8. One visual pass so every page uses the approved patterns.

**Out**

- Any new content the NPO has not published.
- Translating the day pages. They are 繁中 only on the old site and stay that way.
- A CMS, analytics, forms.
- The production hosting switch itself (DNS), which is the NPO's to make. This
  spec only removes the reasons it would break things.

## 5. The coverage test

This is the only thing that can prove the contact's requirement. It runs in the
normal test suite.

**Inventory.** `scripts/build-coverage-inventory.mjs` reads every file in
`legacy/` and the day-page snapshot, and writes one machine-readable list of
content items. Each item has a kind (`event`, `opinion`, `publication`,
`day-entry`, `article`, `page-prose`), an identity (a title, a date, a
filename), and the legacy file it came from.

**Check.** `tests/coverage.test.ts` builds the item list from the content
collections and asserts every legacy item has a match. A missing item fails the
suite and is named in the failure.

**Report.** The same code writes `docs/coverage-report.md`: counts per kind, and
the list of links that still point at `www.fratwn.org`. That second list must be
empty before launch. It is the launch-readiness check.

**Why a test and not a one-time audit.** The repository already has 103 tests
guarding facts that are otherwise invisible — `tests/publications.test.ts` exists
exactly because a mistyped PDF filename would only show up as a 404 in
production. Coverage has the same shape and a much bigger surface.

## 6. 十分鐘知天下

### 6.1 The problem with the old page

Each day page has two sections. 焦點 lists about four highlights. 分區 lists every
item grouped by country. The 焦點 items are copies of 分區 items — the same
sentence, twice, on one screen.

### 6.2 Content model

One record per news item. A highlight is a flag, not a copy.

```
src/content/daily-news/days/2026/20260810.yaml
```

```yaml
date: "2026-08-10"
items:
  - region: 沙烏地阿拉伯        # optional; absent = ungrouped, as 2020 pages are
    text: 沙烏地阿拉伯剛與土耳其…
    href: https://…            # optional; absent before ~2023
    focus: true                 # optional, default false
```

`focus: true` marks the items the editors chose as highlights. The page renders
the list **once**. Highlights are marked in place. If a day has highlights that
do not appear in the regional list — possible in older pages — they are rendered
as their own items with no region.

**Matching rule for the flag.** An item is flagged when its text matches a 焦點
entry after whitespace is normalised. The extractor reports every 焦點 entry it
could not match, so silent loss is impossible; unmatched entries become items
with no region.

### 6.3 Pages and routes

| Route | What it shows |
|---|---|
| `/{locale}/daily-news/` | The archive index, as today: year groups of dated links, now pointing inside the site. |
| `/{locale}/daily-news/{YYYY-MM-DD}/` | One day. Date only — a day page has no title. See §9. |

Day pages exist in all three locales through the normal fallback, since the
content is 繁中 only. Previous and next day links sit on each day page.

### 6.4 Old URLs

`/{YYYY}news/{YYYYMMDD}.html` and the root-level `/{YYYYMMDD}.html` both get a
redirect stub through the existing `src/lib/legacy-map.ts` machinery, so inbound
links keep working after the domain moves.

### 6.5 Fetching

`scripts/fetch-daily-news.mjs` downloads the pages listed in
`src/content/daily-news/archive.yaml`, one at a time with a delay, resuming from
what it already has. The raw HTML lands in `legacy/daily/{YYYY}/` and is
**committed**, same as the rest of `legacy/`: the extraction has to stay
reproducible after the origin is gone. 20–40 MB of text is affordable; the PDF
decision below costs more.

`scripts/extract-daily-news.mjs` already builds the index from the yearly listing
pages and keeps doing that. A second extractor builds the day files.

## 7. Publications

The 16 PDFs are copied into the repository and served from it. 76.3 MB, taking
the repository from 164 MB to about 240 MB, against the 400 MB acceptance
criterion.

`publicationUrl()` stops pointing at `LEGACY_ORIGIN`.
`tests/publications.test.ts` keeps diffing the list against `legacy/About.html`,
and gains a check that each file exists locally.

## 8. The 8 statements

Each becomes an article: text and its own images, migrated the way events were.

```
src/content/articles/20210121/
├── article.yaml     # date, images
└── zh-tw.md         # title and prose
```

They are 繁中 only. Route: `/{locale}/articles/{YYYYMMDD}/`. The 保守觀點 list
links to them instead of the old origin, and `kind: local` in
`src/content/opinions/zh-tw.yaml` becomes an internal link. `2020news/Z*.html`
gets redirect stubs.

Their images (`Z20210121_*.jpg` and the rest) are fetched into `src/images/` by
the existing image pipeline. One set is already there.

## 9. URLs

Owner decision, 2026-09-20: every dated page gets a readable URL made of its
date and an **English** slug, and the same slug is used in all three languages.

```
/zh-tw/events/2026-05-02-7th-anniversary/
/ja/events/2026-05-02-7th-anniversary/
/en/events/2026-05-02-7th-anniversary/
/zh-tw/daily-news/2026-08-10/          # no title exists, so date only
/zh-tw/articles/2021-01-21-us-policy-unchanged/
```

**Why English in a Chinese URL.** A Chinese slug is percent-encoded the moment
anyone copies the link into a chat app, and `%E7%A6%8F%E5%92%8C…` is unreadable
to every reader, Chinese included. English stays readable everywhere. The owner
weighed this and chose readability.

**Why one slug for all three languages.** The language switcher keeps the current
path and swaps only the locale prefix. A per-language slug would break that, and
would give the same event three identities.

### 9.1 Where the slug lives

In `event.yaml`, beside `date` — it is language-neutral, like `gallery`:

```yaml
date: "2026-05-02"
slug: 7th-anniversary      # the title part only; the date prefix is built from `date`
```

The directory name stays `YYYYMMDD`. That is the event's identity, and the
migration, the alias map and the image filenames all depend on it. The URL is
derived; the identity does not move.

The same field is added to the 8 statements' `article.yaml`.

### 9.2 How the slugs are made

`scripts/generate-slugs.mjs` proposes one slug per event:

1. If `en.md` exists, the slug comes from its English title.
2. Otherwise the Chinese title is translated into a few English words.

Rules: lower case, ASCII letters, digits and hyphens only, at most about 40
characters, no leading article ("the", "a"). A collision gets `-2`, following the
existing same-day rule.

**The proposed list is reviewed by the owner in one table — date, Chinese title,
proposed slug — before anything is committed.** Machine translation of ~150
titles will produce some awkward results; this is where they are fixed. After the
review the slugs are frozen: they live in the content files and never regenerate.

### 9.3 Aliases

Only the real old-site URLs redirect: `Domestic.html#20260502`,
`2020news/Z20210121.html`, `20260810.html`, `2024news/20240815.html` and the
rest, through the existing `src/lib/legacy-map.ts` and
`src/pages/[...legacy].html.ts`.

The date-only form (`/zh-tw/events/2026-05-02/`) is **not** kept as an alias.
Owner decision: it was never published, so nothing points at it.

## 10. Navigation and the visual pass

### 10.1 The quiz page is renamed

`forum/` holds 你是左派還是右派？大測驗 — a self-test explaining left and right
politics. It is one article, not a discussion board.

The migration gave it the title 左右大論壇, and that is wrong. **左右大論壇 is a
different thing:** an event series 福和會 ran in 2025, with three sessions
recorded in `Domestic2025.html` and `Domestic.html`, each with its own booklet in
the publications list. Two unrelated things must not share one name.

The old site never gave the page a text label at all. `Conserve.html` links to it
with an image, `LeftorRight.svg`, whose alt text is `Left or Right?`.

Owner decision, 2026-09-21:

| | |
|---|---|
| URL | `/{locale}/left-or-right/` — `forum/` was never public, and `LeftorRight.html` keeps redirecting |
| Label, zh-tw | 左右大測驗 |
| Label, ja | 左右診断テスト |
| Label, en | Left or Right? |
| Page heading | 你是左派還是右派？大測驗, unchanged |

The content directory moves from `src/content/pages/forum/` to
`src/content/pages/left-or-right/`, the `title` in its frontmatter is corrected,
and `legacy-map.ts` points `LeftorRight.html` at the new path.

### 10.2 Navigation

**Subnav under 保守價值.** 保守價值 gains the same three-tab strip 關於本會 has:
保守價值 (the page itself), 左右大測驗, 十分鐘知天下. The table lives in
`src/lib/values-tabs.ts`, mirroring `src/lib/about-tabs.ts`.

> **Corrected while building Task 8.** The sentence that used to end this
> paragraph said `isCurrentSection()` "already lights the header for `forum/`
> and `daily-news/` once they sit under `conservative-values/`". They never sit
> under it — the paragraph below says so itself. So the rule needed a table of
> the extra paths a section owns: `SECTION_PATHS` in `src/lib/site-nav.ts`,
> which gives 保守價值 `left-or-right/`, `daily-news/` and `articles/`.

**Which URLs.** `daily-news/` keeps its path and the quiz moves to
`left-or-right/` (§10.1). Neither becomes a child of `conservative-values/`:
nesting them would buy nothing the contact cares about and would cost a second
round of redirects.

**The visual pass** applies, on every page: the one-row header with the
current-section marker, the tab strip for sub-pages, the section label style
(`.section-label`), and the same gutters and rules. Pages to check: home,
保守價值, 左右大測驗, 十分鐘知天下, section listings, year archives, event pages,
the new article pages.

**The X link** goes in the **footer**, together with the Facebook link, in all
three locales — decision 25, which narrows decision 23. Both are plain text
links. They are not in 關於本會.

The footer also carries the contact block and the donation account on every
page; see decision 24 for the wording per locale.

## 11. Galleries

The `data-archive` attribute and the full-resolution link come out of
`src/components/Gallery.astro`. `ARCHIVE_BASE` stays in
`src/lib/site-config.mjs` for `scripts/prepare-images.mjs`, which still needs it
to fetch originals while the bucket is alive, and gains a comment saying the
build no longer reads it.

`LEGACY_ORIGIN` is deleted when the last reader is gone. The coverage report's
"still points at the old origin" list is what proves that.

## 12. Risks

| Risk | Handling |
|---|---|
| The crawl of 2,088 pages is slow or gets blocked. | One request at a time with a delay, resumable, and it runs once. If pages start failing, it stops and reports rather than writing empty files. |
| Some day pages 404 already. | The extractor records them. They are listed in the coverage report as known losses, with their dates, so the owner can see exactly what the old site itself had already lost. |
| The format drift breaks the extractor on years not sampled. | The extractor fails loudly per page and keeps a list. No page is silently written empty. |
| Repository size. | Measured after each step and recorded in `docs/migration-report.md`. Budget: 400 MB. Expected end state about 280 MB. |
| The NPO shuts the S3 bucket and loses the 3.39 GB of originals. | Out of our control. It goes in writing to the owner, and into `docs/decisions.md`, before launch. |

## 13. Acceptance criteria

1. `npm test` passes, including the new coverage test.
2. `docs/coverage-report.md` lists **zero** links to `www.fratwn.org` from the
   built site.
3. Every one of the ~2,088 dates in `src/content/daily-news/archive.yaml` opens a
   page inside the redesign, or is listed as a page the old site itself no longer
   serves.
4. A day page shows no news item twice.
5. The 16 PDFs, the 8 statements and their images are served from this repository.
6. 左右大測驗 and 十分鐘知天下 are reachable from the header in all three locales.
7. The repository stays under 400 MB.
8. No page uses an older visual pattern than the approved one.
