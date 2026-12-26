# 福和會 fratwn.org — 2026 redesign

A rewrite of [www.fratwn.org](https://www.fratwn.org), the site of 福和會 (FRA
Taiwan), as a static site generated from structured content.

The site is trilingual — 繁體中文 / 日本語 / English — and archives the
organisation's events from 2018 onward.

**Status: content complete, waiting for the switch.** Every piece of content the
old site serves is in this repository and served from it. The coverage test
proves it: 2,915 of 2,918 items, with three allowed exceptions — see below.
Nothing on the new site links back to `www.fratwn.org`, so nothing breaks when
the old files go away.

| | |
|---|---|
| Events | 60, with 60 TW Mandarin, 52 English and 52 Japanese write-ups |
| 保守觀點 opinion cards | 447 of the old site's 449 |
| Statement pages | 8 |
| Publication PDFs | 16, served from this repository |
| 十分鐘知天下 days | 2,224 |
| Old addresses that redirect | 2,301 |
| Tests | 1,494 |

The three exceptions are all named in `KNOWN_LOSSES` in
`scripts/build-coverage-inventory.mjs`, each with its reason, and the coverage
test allows those three and nothing else:

- **2025-10-29** of 十分鐘知天下. The old site lists that date but serves no page
  for it — a 140-byte stub with no news. It was lost before this work started.
- **福和會「十分鐘知天下」每日國際新聞集錦**, the first card of the zh-tw 保守觀點
  list. It is a link to another page of this site, not an opinion, and
  十分鐘知天下 is a tab of the 保守價值 strip, so every page of the section links
  it (decision 30). No content is lost: all 2,224 day pages are here.
- **The second "Pelosi has succeeded in highlighting Taiwan"** in the en
  保守觀點 list. The old English page has this card twice, with the same link.
  The first copy is here, so the article is still listed once.

---

**Before the switch, read [`docs/launch-checklist.md`](docs/launch-checklist.md).**
It is written for the owner, not for a developer. The first item has a deadline:
the 3.39 GB of original photos live only on the old S3 bucket, and 福和會 must
take their own backup before it is shut down.

**Open questions for the owner:** [`docs/open-questions.md`](docs/open-questions.md).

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

Everyday commands:

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/`. Its last step makes the display font files in `dist/fonts/` from the built pages (`integrations/display-fonts.mjs`), and it writes `dist/build-info.json` with the address of the build |
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Vitest unit tests (1,530 at time of writing) |
| `npm run test:tz` | The same tests under two timezones — **see below** |
| `npm run coverage` | Rebuild `docs/coverage-report.md` — **see below** |
| `npm run check:links` | Check every link, canonical URL and sitemap URL of the built `dist/`, under any base path. See `docs/deploy-cloudflare.md` |
| `npm run test:phone` | Check the built `dist/` in headless Chrome at phone size (390 × 844). Fails when a page is wider than the screen, or when a page or one of its files (CSS, fonts, images) does not load |
| `npm run test:controls` | Check in headless Chrome that the controls of the built `dist/` can be used: the groups of 保守觀點, the menus and the rows of years. Fails also when a page or one of its files does not load |
| `npm run prepare` | Regenerate `.astro/` types (runs automatically on install) |

Content scripts. Each one reads the frozen snapshot in `legacy/` and rewrites a
part of `src/content/`. **Edit the script, never the generated file.** They are
re-runnable and each one is idempotent.

| Command | Reads | Writes |
|---|---|---|
| `npm run opinions` | `legacy/Conserve{,EN,JP}.html` | `src/content/opinions/` |
| `npm run daily-news` | the six `legacy/DailyNews*.html` indexes | `src/content/daily-news/archive.yaml` |
| `npm run daily-news:days` | `legacy/daily/{YYYY}/*.html` | `src/content/daily-news/days/` |
| `npm run articles` | `legacy/2020news/Z*.html` | `src/content/articles/` |
| `npm run slugs` | every `event.yaml` and `article.yaml` | `docs/slug-review.md`, then the `slug` fields |

One-shot fetchers. They talk to the old site or to the S3 bucket, so they only
work while those are alive. Nothing in the build calls them.

| Command | What it fetches |
|---|---|
| `npm run images` | Full-size originals from S3, resized into `src/images/` |
| `npm run publications` | The publication PDFs into `src/assets/publications/` |
| `npm run publications:covers` | `src/assets/publications/*.pdf` (the sixteen listed) | A cover picture of each in `src/assets/publication-covers/`, and pages and size in `src/lib/publication-meta.json`. Needs `pdftoppm` and `pdfinfo` (poppler). Run by hand after a PDF changes; the build does not run it |
| `npm run article-images` | The pictures used by the 8 statement pages |
| `npm run daily-news:fetch` | The 2,224 day pages into `legacy/daily/` |

`node scripts/migrate-legacy.mjs` rewrites `src/content/events/` from the legacy
year archives, and `node scripts/sweep-legacy.mjs` crawls the old site looking
for pages the snapshot does not have. Neither has an npm alias because neither is
run casually.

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
slug: "digital-platform-anti-fraud-forum"   # the English half of the URL
section: domestic           # domestic | international
gallery:
  - 20260502_01.jpg         # filenames in src/images/
  - 20260502_02.jpg
hero: 20260502_01.jpg       # optional, defaults to gallery[0]
links:                      # optional, external press coverage
  - url: https://example.com/report
    source: 自由時報
```

The directory name is the identity and never changes; `slug` is only the URL.
`scripts/generate-slugs.mjs` proposes one per event into `docs/slug-review.md`,
the owner corrects it, and the script writes the approved value back.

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

Some events have TW Mandarin prose only. Rather than hiding them from English and
Japanese visitors — which would leave gaps in those archives — every event
exists in every locale. Where a translation is missing, the page shows the
TW Mandarin original wrapped in `<div lang="zh-Hant">` under a notice.

That `lang` attribute is load-bearing, not decoration: it is what makes Chrome and
Safari offer to translate the block, and what stops a screen reader pronouncing
TW Mandarin with an English voice.

Relatedly, **listing cards are deliberately not one big clickable block**. Only
the title, thumbnail and "more…" link are anchors, so the prose stays selectable
and a visitor can copy it into a translation tool. Please don't "improve" this
into a full-card click target.

### Opinions are three independent lists, not one translated list

`src/content/opinions/{zh-tw,ja,en}.yaml` holds the 保守觀點 link list shown on
the `conservative-values/opinions/` page. Unlike events, these are **not** translations of
each other — zh-tw has 328 entries, ja 61 and en 58, pointing at largely
different articles — so each locale is self-contained and there is no fallback
chain.

One card of the legacy 309 is not written: 福和會「十分鐘知天下」每日國際新聞集錦, a
link to another page of this site rather than an opinion. 十分鐘知天下 is a tab of
the 保守價值 strip, so the section links that page from every one of its pages
(decision 30). The coverage test holds that card as a named exception, so the
drop is recorded rather than absorbed.

One card of the legacy English 57 is not written either: the old page shows
"Pelosi has succeeded in highlighting Taiwan" twice, with the same link. The
extractor keeps the first copy and drops any card whose link it has already
seen in the same list. The coverage test holds the second copy as a named
exception too.

The files are generated by `scripts/extract-opinions.mjs` from
`legacy/Conserve{,EN,JP}.html`; edit the script, not the YAML. Two things about
the source are worth knowing before touching it:

- **A card's only date is a `YYYYMMDD` in its thumbnail filename**, and 59% of
  cards have no thumbnail or an undated one. Source order — which is roughly
  reverse-chronological — is therefore the sort key, and the date is optional
  display metadata. The list has no year tabs for the same reason.
- **Cards are found by `a:has(p.colp)`**, the only thing distinguishing them
  from the nav links in the same document. A test pins the three counts, because
  a selector that silently stops matching empties the page instead of failing.

### The About page's publications are sixteen links, kept by hand

`src/lib/publications.ts` holds the 出版品 list — charter, magazine issues, one
booklet per forum — that the legacy About page showed as a row of buttons in its
header. **Do not write an extractor for it**: sixteen entries of two string
fields, from a frozen snapshot, does not need one. What it does have is
`tests/publications.test.ts`, which diffs the list against `legacy/About.html`
and checks that every file exists on disk with a non-zero size.

**The PDFs are in this repository**, in `src/assets/publications/` — 22 files,
76.9 MB. They used to be deep links to `www.fratwn.org/images/`; decision 18
shut that origin down, so `npm run publications` copied them in and
`publicationUrl()` now returns a path this site serves. They live under
`src/assets/`, not `public/`, because a file in `public/` gets no base-path
prefix and would 404 on the deployed subpath.

The list is taken from the legacy `#PC` tree, not `#mobile` — the two drifted and
the mobile one is four years stale. Decision 17 has the details, including why
`FRAregulation2020.pdf`'s 403 turned out not to be a missing document.

### The slogan is text, and the three wordings are not translations

`src/lib/slogan.ts` holds the slogan — 保守價值 並非守舊, the four values, and the
bridge line under the rule. **It is shown on the three 關於本會 tabs, above the
tab strip, and nowhere else** (decision 32, 2026-09-25), which is where the
legacy site had it: `images/FRAslogan{,JP,EN}.svg` opens `About.html` line 46,
above 大事紀 at line 400, and no `Conserve*.html` page ever showed it to a reader.
Decisions 30 and 31 had it on 保守價值 for two days; this is the move back.

**Its headline is a `<p>`, not a heading.** Each 關於本會 tab prints its own title
below the strip, so a heading in the slogan would open an outline above that
title. It is a hand-kept typed module for the same reasons the publications list
is one.

**The legacy site has this only as `images/FRAslogan{,JP,EN}.svg`, with the type
converted to outlines** — no `<text>` element, so no search engine, screen reader
or browser translation can read a word of it, and 424 KB of path data for the
Japanese one. The words were transcribed and are re-set as HTML text; a test
fails if anything under `src/` imports or links those SVGs again.

Like the opinion lists, **the three locales are independent copy, not
translations**, and the structure differs with them: English has *no* four-value
line and *two* bridge lines where TW Mandarin and Japanese have four values and one.
The type makes the values optional rather than sometimes-empty, and
`tests/slogan.test.ts` pins the asymmetry along with the fact that no line is
shared between two locales — a copy-paste between them would render perfectly
and be invisible to anyone who does not read all three languages.

The headline's two halves are joined by a per-locale `separator`, which is copy
and not a CSS margin: Japanese takes none, because its second half opens with the
particle は.

**The block ends with the organisation's own name** — 福和會 / 福和会 / FRA
Taiwan. All three images were fetched and rendered on 2026-09-25 to proofread the
transcription, which was correct everywhere. One thing had been left out:
`FRAslogan.svg` sets 福和會 as type, beside its bridge panel.

`name` is the one field in `slogan.ts` that is **not** all transcription, and it
is worth knowing why. `FRAsloganJP.svg` and `FRAsloganEN.svg` spell no name at
all — they put the FRA globe logo mark in that slot. The owner chose the
footer's wording for those two on 2026-09-27, so the three blocks match and the
site names the organisation the same way in each language. TW Mandarin deliberately
does not follow the footer, which signs off with the registered 社團法人福和會.
If 福和會 ever gives its own Japanese or English wording, `name` is the line to
change. The field stays optional for a locale added later that has none.
`tests/slogan.test.ts` pins each string, pins that ja and en still equal the
footer's, and pins that zh-tw does not.

### 十分鐘知天下 is two collections: an index and 2,224 days

`src/content/daily-news/archive.yaml` holds the 2,225 dates of 十分鐘知天下,
2020–2026, generated by `scripts/extract-daily-news.mjs` from the six
`legacy/DailyNews*.html` indexes.

`src/content/daily-news/days/{YYYY}/{YYYYMMDD}.yaml` holds the news itself, one
file per day, 2,224 files and 17.8 MB, generated by
`scripts/extract-daily-news-days.mjs`. Edit the scripts, not the YAML.

**The day pages are served by this site now.** Decision 16 had left them on the
old origin on the grounds that migrating them would double the image budget. That
was measured and found to be wrong: a day page carries no photos at all, only the
shared page furniture, so the whole archive is text. Decision 19 reversed it.

**`legacy/daily/{YYYY}/*.html` is the source for re-extraction.** Those are the
2,224 day pages as the old site served them, fetched once by
`scripts/fetch-daily-news.mjs` and committed — 38.2 MB of HTML. After the old
site is switched off they are the only copy, so `npm run daily-news:days` can be
re-run at any time against them. Do not delete that directory to save space.

- **A day is one page**, `/{locale}/conservative-values/daily-news/{YYYY-MM-DD}/`, with previous and
  next links that step over the archive's gaps.
- **A year is one page**, `/{locale}/conservative-values/daily-news/{YYYY}/`, and
  `/{locale}/conservative-values/daily-news/` serves the newest year. All the
  dates in one column made a 64,000 px page at 360 px, when there were 2,088
  of them.
- **Each item appears once.** The old page printed a 焦點 block and then the same
  sentences again under 分區. Here a highlight is a flag on the item, marked in
  place (decision 20).
- **The content is TW Mandarin only** — there is no `DailyNewsEN/JP.html`
  — so all three locales serve the same items, wrapped in `lang="zh-Hant"` on ja
  and en. The dates are formatted per locale from the ISO date rather than
  reusing the TW Mandarin `8月10日` label.
- **The archive is not every calendar day.** 2021 has 356 entries and 2020 starts
  in November; days missing from the index are missing from the old site too, so
  none may be synthesised. The extractor refuses to write unless it finds exactly
  2,225, with the per-year counts it expects.
- **Day links are found by `a:has(div.daily)` *and* an `href` shaped like
  `YYYYMMDD.html`.** Both halves matter: the year buttons at the foot of each
  index link `DailyNews2024.html`, and `DailyNews2020.html` lists 77 further
  entries, in identical markup, that point at articles on peoplenews.tw rather
  than at day pages. Those 77 are counted and reported, never silently dropped.

### The 8 statement pages are articles

`src/content/articles/{YYYYMMDD}/` holds the eight 福和會 statements the old site
served as `2020news/Z*.html`, written by `scripts/migrate-articles.mjs`. Each has
an `article.yaml` — date, slug, images, and an optional `cta` block — and a
`zh-tw.md` with the title and the prose. They are linked from the 保守觀點 list
and routed at `/{locale}/articles/{slug}/`.

### The coverage test is the launch gate

`scripts/build-coverage-inventory.mjs` builds two lists — what the old site has,
read from `legacy/`, and what this repository has, read from `src/content/` — and
diffs them. `npm run coverage` writes the result to
[`docs/coverage-report.md`](docs/coverage-report.md).

`tests/coverage.test.ts` **fails** when anything on the old site has no match
here. The only allowed exceptions are in `KNOWN_LOSSES` in the script: three
items, each with the reason written next to it. The test pins that list key by
key, so adding another exception fails until a person edits the test too.

It also fails when the string `www.fratwn.org` appears anywhere under `src/` or
anywhere in `dist/` after a build. Those are two separate checks on purpose: the
first reads what a person wrote, the second reads what a visitor is served.

One build is different: the launch build, made with
`SITE_URL=https://www.fratwn.org`. There the host is the site's own, so the
scan of `dist/` allows the addresses of the new site and still fails on every
other address on that host, old addresses included. `docs/deploy-cloudflare.md`
has the rule.

The tests that read `dist/` pass on every build. The build writes
`dist/build-info.json` with its address, and the tests read the address from it
(`tests/built-site.ts`), so `npm test` needs no environment variables.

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
  markup variants exist only for the nav — different
  interaction models CSS cannot bridge — and both are generated from one array.

---

## Layout

```
src/
├── content/events/        # 60 event directories
├── content/articles/      # the 8 statement pages
├── content/pages/         # about, conservative-values, daily-news, left-or-right
├── content/people/        # the board roster
├── content/opinions/      # one generated YAML list per locale — see above
├── content/daily-news/    # archive.yaml, plus days/{YYYY}/ — 2,224 files
├── images/                # 1,216 committed web-sized derivatives (187 MB)
├── assets/publications/   # the 22 PDFs this site serves (77 MB)
├── lib/                   # locale, translation, slugs, daily-news, legacy-map, breadcrumb, …
├── components/            # EventCard, Gallery, TabStrip, DailyNewsDay, SiteFooter, …
├── layouts/               # BaseLayout
├── pages/                 # routes, including [...legacy].html.ts and [...deploy].ts
└── styles/                # tokens.css, base.css
scripts/                   # the fetchers, the migrators and build-coverage-inventory.mjs
legacy/                    # frozen snapshot of the old site — not built
legacy/daily/{YYYY}/       # the 2,224 fetched day pages — the source for re-extraction
docs/                      # audit, decisions, open questions, launch checklist, spec, plan
```

`legacy/` is 41.1 MB and `src/` is 286 MB, almost all of it images and PDFs.
Tracked content is 385 MB across 6,858 files. The migration spec set a limit of
400 MB. No test checks it.

### URLs

All three locales are prefixed; `/` redirects to `/zh-tw/`.

```
/zh-tw/                                    the home page
/zh-tw/domestic/                           the newest year of 國內活動
/zh-tw/domestic/2019/                      one year
/zh-tw/events/2026-05-02-digital-platform-anti-fraud-forum/  one event: the date plus an English slug
/zh-tw/about/                              關於本會: the introduction
/zh-tw/about/timeline/                     大事紀
/zh-tw/about/roster/                       福和會成員
/zh-tw/about/publications/                 出版品
/zh-tw/conservative-values/                保守價值: the table with the six points, the text
/zh-tw/conservative-values/opinions/       保守觀點, the list in groups by year
/zh-tw/conservative-values/left-or-right/  左右大測驗
/zh-tw/conservative-values/daily-news/     十分鐘知天下, newest year
/zh-tw/conservative-values/daily-news/2024/       one year
/zh-tw/conservative-values/daily-news/2026-08-10/ one day
/zh-tw/conservative-values/articles/2021-01-21-.../ one statement
/Domestic.html                             legacy, redirects
```

**Both sections with a tab strip nest their pages** (decision 31). 關於本會 always
did; 保守價值 kept its quiz, its archive and its statements at the top level until
2026-09-25, and they moved under `conservative-values/`. The section's path is
written once, as `VALUES_SECTION_PATH` in `src/lib/values-tabs.ts`, and
`VALUES_TAB_PATH`, `DAILY_NEWS_PATH` and `articlePath()` are built from it.

Nothing links the old top-level paths and no redirect was written for them: they
were only ever served by this preview build. The **old site's** URLs —
`LeftorRight.html`, `DailyNews2023.html`, `20260810.html`,
`2024news/20241231.html`, `2020news/Z20210121.html` — all still land, because
every target in `src/lib/legacy-map.ts` is built from those same path functions.

**Every dated page carries an English slug** (decision 22). The directory name
stays `YYYYMMDD` — that is the identity the migration depends on — and the URL
is built from `date` plus `slug` by `src/lib/slugs.ts`. Every link to an event
goes through `eventUrl()`; no component builds the path itself.

**Two sections have a tab strip**, and they share one component
(`src/components/TabStrip.astro`) reading two tables (`src/lib/about-tabs.ts`,
`src/lib/values-tabs.ts`). 關於本會 is 關於本會 (the introduction) / 大事紀 / 福和會成員 / 出版品; 保守價值 is
保守價值 / 保守觀點 / 左右大測驗 / 十分鐘知天下. The strip is ordinary navigation — links
with `aria-current` — for this reason: a panel switcher
would need JavaScript, or would leave the tabs sharing one URL, one `<title>`
and one `<h1>`. Each tabbed page names itself once, at the page title size
(decision 29).

**The strip stands in the light strip under the header, where a deeper page
has its breadcrumb.** The order on a tabbed page is header → strip → the head
band with the page's `h1` → content. On the three 保守價值 pages the `h1` is
inside that page's own hero (`src/components/ValuesHero.astro`, decision 31):

| Page | Its hero holds |
|---|---|
| `conservative-values/` | the `h1` 保守價值, then the table with the six value points (`ValueTable.astro`, the same block as in the home hero; English shows the draft translation, Q7 in `docs/open-questions.md`), in English also the Barry Goldwater quotation (`src/lib/value-points.ts`), then the 全球保守政黨與組織 prose |
| `left-or-right/` | 你是左派還是右派？大測驗, the introduction, and the 什麼是左膠? section |
| `daily-news/` | 十分鐘知天下 and its one-line introduction |

The legacy English page has no list of the six points; the quotation was its
prose. So the English table shows a draft translation, and the quotation stays.
The table is on the landing page only: a section introduces itself once, and the
header and the submenu already say which one you are in. Nothing in a hero below its `h1` is a heading, so the one `h1` per page
still holds — and `ValuesHero.astro` throws at build time if any of the three
pages is given no heading or an empty one, because that is the way to end up with
a page that has no `h1` at all. The year and day pages of 十分鐘知天下 carry no
hero — a reader who opened one day's news should reach it without scrolling past
an introduction.

`left-or-right/` is one Markdown file printed in two places, cut at its
`## 測驗開始` heading by `src/lib/prose-split.ts`. That cut throws if the heading
is ever missing, renamed or doubled, so the page can never quietly end up with
everything on one side of the cut.

**The light strip under the header holds the submenu or the breadcrumb, never
both.** The rule: a page that is an item of its section's submenu shows that
submenu; every other page below the home page shows the breadcrumb.

| The strip shows | Pages |
|---|---|
| The submenu (tabs) | the four 關於本會 pages; the three 保守價值 pages |
| The submenu (years) | 國內活動 and 國際交流: the section's first page and each year page |
| The breadcrumb | one event; one article of 保守觀點; one year and one day of 十分鐘知天下 |
| Nothing | the home page |

The years of 十分鐘知天下 are a list inside one sub-page, not the section's
submenu, so they stay in the page and its year pages keep the breadcrumb. The
breadcrumb is built from the same three navigation tables as the menus, so the
two cannot disagree. The site emits no breadcrumb structured data.

**2,301 legacy URLs survive.** How they are answered depends on the host:

| Host | What answers an old address |
|---|---|
| GitHub Pages | All 2,301 are HTML stubs with a canonical link and a meta refresh. GitHub Pages cannot send a 301. |
| Cloudflare | 2,231 get a real 301 from `_redirects`. The other 70 stay stubs. |

The 70 are the pages that carried `#YYYYMMDD` links. Each has a small inline
script that maps the fragment to that event's page, because a fragment never
reaches the server. [`docs/deploy-cloudflare.md`](docs/deploy-cloudflare.md)
has the rules.

---

## Images

The repository carries web-sized derivatives, longest edge 1600 px — 1,216 files,
187 MB in `src/images/`. `npm run images` fetches anything missing from the old
S3 bucket and is resumable; it never refetches a file already present.

**The full-size originals are not here, and they are not linked from here.** They
live on the old S3 bucket: 3.39 GB, about 1,100 files. Decision 23 removed the
gallery's `data-archive` attribute and the "see the original" link, because the
bucket is shut down together with the old site.

**福和會 must back that bucket up before it goes.** The site does not need it, but
it is the only copy of their photo archive. See
[`docs/launch-checklist.md`](docs/launch-checklist.md) section 1.

A gallery tile still links its own 1600 px copy inside this repository. A tile is
cropped to 640×427, so without that link a panoramic photo would have no
uncropped view anywhere on the site.

---

## Background reading

The reasoning behind the design is written down, and is worth skimming before
making structural changes:

| Document | What it covers |
|---|---|
| [`docs/design/guide.md`](docs/design/guide.md) | The design rules. Read it before you add or change a page. |
| [`docs/design/roundtable.md`](docs/design/roundtable.md) | The longer record of how the design was worked out |
| [`docs/launch-checklist.md`](docs/launch-checklist.md) | What to do before and after the DNS change. For the owner. |
| [`docs/open-questions.md`](docs/open-questions.md) | What is still waiting for 福和會 |
| [`docs/decisions.md`](docs/decisions.md) | Decisions 1–29, with rejected alternatives |
| [`docs/coverage-report.md`](docs/coverage-report.md) | Generated. What the old site has, and whether this repository serves it. |
| [`docs/legacy-site-audit.md`](docs/legacy-site-audit.md) | What the old site is, measured |
| [`docs/migration-report.md`](docs/migration-report.md) | Generated. What each legacy file produced. |
| [`docs/daily-news-fetch-report.md`](docs/daily-news-fetch-report.md) | Generated. The crawl of the day pages. |
| [`docs/slug-review.md`](docs/slug-review.md) | The English slug proposed for every dated page |
| [`docs/superpowers/specs/`](docs/superpowers/specs/) | The approved design specs |
| [`docs/superpowers/plans/`](docs/superpowers/plans/) | The implementation plans |

Two things that look like open questions and are not. `FRAregulation2020.pdf`
returns 403 on the old site: it is the *mobile* tree's stale copy of a charter
the desktop tree links as `FRAregulation2024.pdf`, which returns 200
(decision 17). The Elfsight X feed on the English home page is gone: both social
links are plain links in the footer now, in all three locales (decision 25).

## Deployment

GitHub Pages, built by GitHub Actions, served today from
`https://etblue.github.io/2026-redesign.fratwn.org/`.

The same build can also go to Cloudflare Pages at the root of a domain. A second
workflow, `.github/workflows/deploy-cloudflare.yml`, does that once its
repository variables are set. `docs/deploy-cloudflare.md` has the setup.

**At launch the site moves to `www.fratwn.org`.** `site` and `base` in
`astro.config.mjs` read the environment variables `SITE_URL` and `BASE_PATH`
(`src/lib/deploy-env.mjs`). Set them to `https://www.fratwn.org` and `/`. On
GitHub Pages also add a `public/CNAME`. Every URL in the build derives from
those two values, so this has to happen before the switch, not after. `docs/launch-checklist.md` section 2 says the same
thing in the owner's words.
