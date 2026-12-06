# Finish the redesign — implementation plan

**Status: finished, 2026-09-27.** Every task below is done. The boxes of Tasks
1–7 and 10 were ticked afterwards, in one pass, because the agents that did that
work did not tick their own; the commits are the real record.

Work that came after this plan — the 保守價值 reorganisation, the nested URLs and
the slogan moving back to 關於本會 — is not in this file. It is recorded as
decisions 30, 31 and 32 in [`../../decisions.md`](../../decisions.md).

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make the redesign serve every piece of content the old site serves, so
`www.fratwn.org` can be switched over without losing anything, and give every
page the approved look.

**Spec:** [`../specs/2026-09-20-full-content-migration-design.md`](../specs/2026-09-20-full-content-migration-design.md).
**Earlier spec:** [`../specs/2026-08-11-fratwn-rewrite-design.md`](../specs/2026-08-11-fratwn-rewrite-design.md).
**Decisions:** [`../../decisions.md`](../../decisions.md).

**Architecture:** unchanged. Content collections under `src/content/`, pure
TypeScript helpers in `src/lib/` with Vitest tests, Astro components that consume
them, one-shot scripts in `scripts/`. This plan adds two collections
(`daily-news/days`, `articles`), one field (`slug`), and removes every runtime
read of `LEGACY_ORIGIN`.

## Global constraints

Everything in the 2026-08-11 plan's "Global Constraints" still holds. In short:
Node ≥ 22.12.0; locales exactly `zh-tw` / `ja` / `en`; no JavaScript shipped to
the browser; no image in `public/`; every internal link through
`getRelativeLocaleUrl()`; dates built with `Date.UTC(...)` and formatted with
`timeZone: 'UTC'`; commit after every task with Conventional Commits.

New constraints from this spec:

- **No new page may link to `www.fratwn.org`.** The coverage report counts them
  and the count has to reach zero by Task 11.
- **`npm test` and `npm run test:tz` stay green after every task.**
- **Repository stays under 400 MB.** Measure after Task 2 and Task 5.
- **Nothing is written to the content collections by hand** where a script can
  produce it. The old site is the source; the scripts are re-runnable.

---

## Task 1: Coverage inventory and report

**Files:**
- Create: `scripts/build-coverage-inventory.mjs`, `tests/coverage.test.ts`, `docs/coverage-report.md`
- Read: everything in `legacy/`, `src/content/`

**Interfaces:**
- Produces: `coverageInventory()` returning `{kind, id, title, source}[]` for legacy content, and `builtInventory()` for what the site has. Later tasks shrink the gap list.

- [x] **Step 1: Write the legacy inventory**

Walk `legacy/*.html` and `legacy/2020news/*.html`. Emit one item per piece of
content: `event` (from `<p class="title">` blocks, deduplicated across the `#PC`
and `#mobile` trees), `opinion` (from `Conserve*.html`), `publication` (the PDF
filenames in `About.html`), `article` (the 8 `2020news/Z*.html` pages),
`page-prose` (每 standalone page), `day-index` (the dated links in
`DailyNews*.html`).

- [x] **Step 2: Write the built inventory**

Read the content collections directly from disk — YAML and Markdown frontmatter —
not from `dist/`. The test must run without a build.

- [x] **Step 3: Report, do not fail yet**

`tests/coverage.test.ts` asserts only that the inventory builds and that the
report is current. The strict assertion arrives in Task 11, when the gaps are
closed. The report lists, per kind: legacy count, covered count, missing ids, and
a separate section "links that still point at www.fratwn.org" counted from
`src/content/` and `src/lib/`.

**Verification:** `npm test` green. `docs/coverage-report.md` shows a missing
list that matches what this plan is about to fix (2,088 day pages, 16
publications, 8 articles).

---

## Task 2: Bring the 16 publication PDFs into the repository

**Files:**
- Create: `scripts/fetch-publications.mjs`, `src/assets/publications/*.pdf`
- Modify: `src/lib/publications.ts`, `src/components/Publications.astro`, `tests/publications.test.ts`

- [x] **Step 1: Fetch** the 16 files listed in `src/lib/publications.ts` from
  `https://www.fratwn.org/images/`. Skip `FRAregulation2020.pdf`, which 403s and
  is superseded (decision 17). Expected total 76.3 MB.
- [x] **Step 2: Serve them from the site.** PDFs are not images, so `public/` is
  wrong for a different reason than images: `public/` files get no base prefix.
  Import them through `src/assets/` so Astro emits a based URL, and check the
  emitted href in the built HTML.
- [x] **Step 3:** `publicationUrl()` no longer reads `LEGACY_ORIGIN`. The test
  keeps diffing the list against `legacy/About.html` and gains a check that every
  file exists on disk with a non-zero size.

**Verification:** `npm run build`, then grep `dist/` for `fratwn.org/images` —
no hit from the publications list. Record the new repository size in
`docs/migration-report.md`.

---

## Task 3: The 8 statements become articles

**Files:**
- Create: `src/content/articles/<YYYYMMDD>/{article.yaml,zh-tw.md}`, `scripts/migrate-articles.mjs`, `src/pages/[locale]/articles/[slug].astro`, `tests/articles.test.ts`
- Modify: `src/content.config.ts`, `src/content/schema.ts`, `src/content/opinions/zh-tw.yaml`, `src/components/OpinionList.astro`, `src/lib/legacy-map.ts`

- [x] **Step 1: Schema.** `article.yaml` carries `date`, `slug` (added in Task 4;
  write the field now, leave it empty until then), `images`. `zh-tw.md` carries
  `title` and the prose.
- [x] **Step 2: Migrate** the 8 pages in `legacy/2020news/Z*.html` with a script,
  reusing the paragraph and image handling in `scripts/migrate-legacy.mjs`.
  Images (`Z20210121_*.jpg` and the rest) go through the existing image pipeline
  into `src/images/`; one set is already there.
- [x] **Step 3: Route and link.** `/{locale}/articles/{slug}/`. The 保守觀點 list
  turns each `kind: local` entry into an internal link. Add the 8 legacy paths to
  `legacy-map.ts` so `2020news/Z20210121.html` redirects.
- [x] **Step 4: The opinion cards' own PDFs.** Found by the Task 2 agent, and
  missed by this plan. Eight cards in `src/content/opinions/zh-tw.yaml` link a
  PDF at `www.fratwn.org/images/`. Two of them, `20190317.pdf` and
  `EnterpSpirit.pdf`, are already in `src/assets/publications/` — point those
  cards at the local copy. Fetch the other six with
  `scripts/fetch-publications.mjs`, extended to take this list:
  `FRAonTrumpQuitWHO.pdf`, `HealthCare.pdf`, `OpenLetterCH.pdf`,
  `OpenLetterEN.pdf`, `TheHills0604.pdf`, `Trump20202529.pdf`. A file that 403s
  is reported, not silently skipped.
- [x] **Step 5: Test** that all 8 articles exist, that each has prose, and that
  no entry in `opinions/*.yaml` still holds a `www.fratwn.org` URL of any kind.

**Verification:** `npm test` green; coverage report's `article` gap is zero.

---

## Task 3b: pictures in the articles, and the call-to-action banner

Owner decisions of 2026-09-21, after reviewing Task 3.

**Files:**
- Create: `src/components/CallToAction.astro`, `tests/call-to-action.test.ts`
- Modify: `src/content/schema.ts`, `src/content/articles/*/`, `scripts/migrate-articles.mjs`, `src/components/` article page, `src/styles/base.css`, `docs/decisions.md`

- [x] **Step 1: The two Wikimedia pictures are copied in, with a credit line.**
  Both are public domain, checked through the Commons API:
  - `Deng_Xiaoping_and_Jimmy_Carter…183300.tif` — US National Archives. The URL
    the old page uses is a thumbnail Wikimedia no longer serves, which is why the
    old page shows a broken image. Fetch the original file and convert it to JPEG.
  - `Christ_and_the_Pharisees,_from_Das_Plenarium_MET_DP849957.jpg` —
    Metropolitan Museum.
  Each gets a visible credit under the picture: the title, the source, and
  "public domain". Store the credit in the content file, not in the component.

- [x] **Step 2: The FAO photo stays an external link, for now.** Owner decision:
  keep loading `https://www.fao.org/typo3temp/pics/6b3db05a23.jpg` from FAO, as
  the old site does, and decide later with the site owner. Note the `http://` in
  the old markup redirects to `https://`; use the `https://` URL.
  **Write the open question into `docs/decisions.md` under Open**, in these
  terms: the photo is FAO's own material with no licence statement on the file;
  it illustrates the word CODEX in three 萊豬 statements; it is the only picture
  on this site loaded from another organisation; the owner will discuss it with
  福和會 and then either copy it in with credit or drop it.

- [x] **Step 3: The banner moves out of the article and becomes a call to
  action.** `20190317_0.jpg` at the foot of `Z20201110.html` is not about that
  statement. It advertises 福和會's own publication 迷失的台灣財經政策·福和會座談文集
  and links to `20190317.pdf`.

  Owner decision: banners like this go in their own section above the footer, and
  **the text inside the picture is shown as text as well as the picture**, so it
  can be read, searched and translated.

  Content model, an optional `cta` block in `article.yaml` — and the same shape
  works later for events, so put the schema where both can use it:

  ```yaml
  cta:
    image: 20190317_0.jpg
    href: 20190317.pdf          # a file in src/assets/publications/, or a URL
    headline: 迷失的台灣財經政策
    subhead: 福和會座談文集
    items:                       # optional; the rows printed on the banner
      - title: 蹉跎財稅體制，減損經濟活力
        people: "主談人：顏慶章博士　與談人：吳德豐副所長　與談人：林桓博士"
  ```

  **Transcribe the text from the picture, then check every name against
  `src/assets/publications/20190317.pdf`, which is in this repository.** Do not
  guess a name. A name you cannot confirm goes in your report, not in the file.

- [x] **Step 4: The component.** `CallToAction.astro` renders the picture and the
  text side by side on a wide screen, stacked on a narrow one. The picture is
  decorative once the text is there, so give it an empty `alt` and let the text
  carry the meaning. The whole block links to the target. It sits above the
  footer, after the article prose.

- [x] **Step 5: Test** that the article no longer shows the banner inside its
  prose, that the call-to-action section exists once, that its text matches the
  content file, and that the link resolves to the local PDF with the base path.

**Verification:** `npm test`; build; show the rendered text of the call-to-action
block from `dist/`, and show that the three FAO articles load the picture from
`https://www.fao.org/`.

---

## Task 4: English slugs and the new URL shape

**Files:**
- Create: `scripts/generate-slugs.mjs`, `src/lib/slugs.ts`, `tests/slugs.test.ts`, `docs/slug-review.md`
- Modify: every `src/content/events/*/event.yaml`, every `src/content/articles/*/article.yaml`, `src/content/schema.ts`, `src/pages/[locale]/events/[slug].astro`, `src/pages/[locale]/articles/[slug].astro`, `src/components/EventCard.astro`, `src/lib/legacy-map.ts`

**Interfaces:**
- Produces: `eventUrl(entry, locale)` and `articleUrl(entry, locale)` in `src/lib/slugs.ts`. **Every** link to an event goes through it — no component builds the path itself.

- [x] **Step 1: The rule, tested first.** `buildPath(date, slug)` returns
  `2026-05-02-7th-anniversary`, or `2026-05-02` when `slug` is empty. Slug rules:
  lower case, `[a-z0-9-]` only, no leading article, at most ~40 characters.
  Collisions get `-2`, in the same order rule events already use.
- [x] **Step 2: Propose slugs.** The script fills from `en.md`'s title when one
  exists, and otherwise translates the Chinese title into a few English words.
  It writes `docs/slug-review.md`: a table of date, Chinese title, English source
  (translated or from `en.md`), proposed slug.
- [x] **Step 3: STOP. The owner reviews `docs/slug-review.md` before anything is
  written into content files.** Do not continue past this step without their
  reply. Apply their corrections, then write the `slug` field into each
  `event.yaml` and `article.yaml`.
- [x] **Step 4: Switch the routes** to `{date}-{slug}`. The directory name stays
  `YYYYMMDD` — it is the identity and the migration depends on it.
- [x] **Step 5: Aliases.** Legacy `.html` paths and `#anchor` ids keep resolving
  through `legacy-map.ts`, now to the slug URL. The date-only form is **not** an
  alias (owner decision).

**Verification:** `npm test`; build and check that no `dist/` page links to a
`/events/YYYYMMDD/` path; spot-check three redirect stubs.

---

## Task 5: Fetch the 十分鐘知天下 day pages

**Files:**
- Create: `scripts/fetch-daily-news.mjs`, `legacy/daily/{YYYY}/*.html`, `docs/daily-news-fetch-report.md`
- Modify: `package.json`

- [x] **Step 1: Polite, resumable crawl** of the ~2,088 URLs in
  `src/content/daily-news/archive.yaml`. One request at a time, a delay between
  requests, skip files already on disk, retry a failure once.
- [x] **Step 2: Stop on trouble.** If 10 requests in a row fail, stop and report.
  Never write an empty or error-page file.
- [x] **Step 3: Report** every URL that did not return 200, with its date. Those
  are pages the old site itself has already lost; they become known gaps in the
  coverage report, not silent holes.

**Verification:** the report's fetched count plus its failure count equals the
number of entries in `archive.yaml`. Record the repository size again.

---

## Task 5b: the 21 translated year archives nobody knew about

**Found on 2026-09-21**, when the owner linked `DomesticEN2020.html` — a page
that is live, holds real content, and **was never in the `legacy/` snapshot**.
Probing every name pattern found 21 such pages.

This is the largest content gap in the project. The audit of 2026-08-10 recorded
"year archives are 繁中 only, except `International2020JP.html`". That is wrong.

**Why they were missed:** the file names are inconsistent. Domestic writes the
locale before the year, International writes it after.

| Live, missing from the snapshot | Pages |
|---|---|
| `DomesticEN2018` … `DomesticEN2021` | 4 |
| `DomesticJP2018` … `DomesticJP2021` | 4 |
| `International2019EN` … `International2025EN` | 7 |
| `International2019JP`, `International2021JP` … `International2025JP` | 6 |

Today the redesign has 54 events, **6 with English prose and 6 with Japanese**.
These pages hold roughly 20 more of each.

**Files:**
- Create: `legacy/DomesticEN2018.html` and the other 20; `scripts/sweep-legacy.mjs`
- Modify: `scripts/migrate-legacy.mjs`, `src/content/events/*/`{`en.md`,`ja.md`},
  `docs/legacy-site-audit.md`, `docs/migration-report.md`, `docs/coverage-report.md`,
  `scripts/build-coverage-inventory.mjs`, `src/lib/legacy-map.ts`

- [x] **Step 1: Sweep the live site first, before fetching anything.** Write
  `scripts/sweep-legacy.mjs`. Start from the three home pages, follow every
  internal link, and also try the name patterns the site uses
  (`{Section}{LOCALE}{YEAR}`, `{Section}{YEAR}{LOCALE}`, for 2018–2026, both
  sections, both locales, plus `Conserve`, `About`, `DailyNews`, `LeftorRight`).
  Report every URL that returns 200 and is not in `legacy/`. **Do not assume the
  21 are all of them** — that assumption is what caused this gap.

- [x] **Step 2: Fetch what the sweep finds** into `legacy/`, keeping the old file
  names, and commit them. The snapshot is the source of truth after the old site
  is gone.

- [x] **Step 3: Migrate the prose.** These pages hold the same events the Chinese
  archives hold, written in English and Japanese. Each becomes `en.md` or `ja.md`
  in the matching event's directory. `scripts/migrate-legacy.mjs` already does
  this for `DomesticEN.html`; extend its `SOURCES` table.

- [x] **Step 4: Report what does not match.** A translated write-up whose event
  has no Chinese page is a real possibility and must not be dropped silently.
  List them by date and title in your report and in `docs/migration-report.md`.
  Do not invent a Chinese event for one.

- [x] **Step 5: Count them in the coverage test.** `build-coverage-inventory.mjs`
  skips `DomesticEN.html` and its siblings on purpose, to avoid double counting,
  and the same rule hides these. Add a kind that counts translations: for each
  event, which locales the old site had, and which the redesign has. Then a
  missing translation fails the test instead of hiding.

- [x] **Step 6: Correct the audit.** `docs/legacy-site-audit.md` says the year
  archives are Chinese only. Fix that line, say how many files the old site
  really has, and record how the gap was found.

**Verification:** `npm test`; `npm run coverage` shows the new translation counts;
the report lists every event whose English or Japanese page exists on the old site
and in the redesign.

**Done 2026-09-21.** The sweep found **23** pages, not 21: the 21 translated
archives, plus `International2025.html` (a Chinese year archive) and
`DailyNews2025.html` (a second index of the 365 days of 2025). Neither of the two
extra pages lost any content — every event and every date on them is also on a
page the snapshot already had.

Fixing the parser to read the 2018–2021 markup, which wraps nothing around an
event, recovered 24 translated write-ups **and 8 Chinese events**. Events went
from 54 to 56; English prose from 6 events to 32; Japanese from 6 to 31. The
coverage report gained a `translation` kind, 119 items, 0 missing. See
decision 27.

---

## Task 6: Extract the day pages into content

**Files:**
- Create: `scripts/extract-daily-news-days.mjs`, `src/content/daily-news/days/{YYYY}/{YYYYMMDD}.yaml`, `tests/daily-news-days.test.ts`
- Modify: `src/content.config.ts`, `src/content/schema.ts`, `docs/migration-report.md`

- [x] **Step 1: Schema first.** `date`, then `items[]` of
  `{region?, text, href?, focus?}`. Reject an empty `items`.
- [x] **Step 2: Parse both shapes.** 2020 pages have 焦點 and no 分區; later
  pages have both; external links appear from about 2023. Treat 分區 and `href`
  as optional. A page that parses to nothing is an error, listed by date, not a
  written-out empty file.
- [x] **Step 3: Fold 焦點 into the list.** Match a 焦點 entry to a 分區 item by
  normalised text. A match sets `focus: true` on that item — the text is stored
  once. An unmatched 焦點 entry becomes its own item with no region, and is
  counted in the report.
- [x] **Step 4: Test with real samples,** not fixtures invented here: one page
  from each of 2020, 2021, 2023, 2024, 2026. Assert the item counts, that no
  `text` appears twice in one day, and that focus flags survive.

**Verification:** `npm test`; the report shows how many days were written, how
many 焦點 entries could not be matched, and the largest and smallest day.

---

## Task 7: Day pages, index, and the new layout

**Files:**
- Create: `src/pages/[locale]/daily-news/[date].astro`, `src/components/DailyNewsDay.astro`, `tests/daily-news-nav.test.ts`
- Modify: `src/components/DailyNewsArchive.astro`, `src/pages/[locale]/[page].astro`, `src/lib/legacy-map.ts`, `src/styles/base.css`

- [x] **Step 1: Route** `/{locale}/daily-news/{YYYY-MM-DD}/` for all three
  locales. The content is 繁中 only, so the prose is wrapped in `lang="zh-Hant"`
  on the other two, following the existing treatment.
- [x] **Step 2: The layout the owner asked for.** Each item once, grouped by
  region, highlights marked in place — never repeated as a separate 焦點 block.
  Where an item has a source link, the whole item links out with the ↗ the rest
  of the site uses.
- [x] **Step 3: Previous and next day** links, from the sorted date list.
- [x] **Step 4: The index** (`daily-news/`) now links inside the site instead of
  to `www.fratwn.org`, keeping its year grouping and year nav.
- [x] **Step 5: Redirect stubs** for `/{YYYY}news/{YYYYMMDD}.html` and the
  root-level `/{YYYYMMDD}.html`.

**Verification:** build; open three day pages across different years; check no
item text appears twice on one page; check the index links are internal.

---

## Task 8: Rename the quiz page, 保守價值 subnav, and the X link

**Files:**
- Create: `src/lib/values-tabs.ts`, `tests/values-tabs.test.ts`
- Modify: `src/components/AboutTabs.astro` (or a shared `TabStrip`), `src/pages/[locale]/[page].astro`, `src/components/Publications.astro`, `src/styles/base.css`

- [x] **Step 1: Rename the quiz page** (spec §10.1). Move
  `src/content/pages/forum/` to `src/content/pages/left-or-right/`, correct its
  frontmatter title from 左右大論壇 — the name of a different thing, an event
  series — to 你是左派還是右派？大測驗, update the `SLUGS` list in
  `src/pages/[locale]/[page].astro`, and point `LeftorRight.html` in
  `legacy-map.ts` at `left-or-right/`.
- [x] **Step 2: The tab table**, mirroring `src/lib/about-tabs.ts`: 保守價值,
  左右大測驗 (ja 左右診断テスト, en Left or Right?), 十分鐘知天下, in all three
  locales. `daily-news/` keeps its path; neither page moves under
  `conservative-values/`.
- [x] **Step 3: Share the tab strip** between 關於本會 and 保守價值 rather than
  copying the component. The two must not drift.
- [x] **Step 4: Header marker.** `isCurrentSection()` must light 保守價值 while a
  visitor is on `forum/`, `daily-news/`, or a day page. This needs a rule, since
  those paths do not start with `conservative-values/` — add the tab paths to the
  section's match list and test each case, including `left-or-right/`.
- [x] **Step 5: The footer carries the contact block.** Owner decision,
  2026-09-21, and a gap the coverage test does not catch, because it counts
  content, not the furniture around it.

  37 of the 39 legacy pages end with this block. **None of it is in the redesign
  today** — the footer has only the organisation's name. For a charity the
  donation account is not a detail.

  ```
  聯絡電話：(02) 2716-6180
  服務信箱：fratwn2018@gmail.com
  聯絡地址：105403 台北市南京東路三段346號3樓
  捐款帳號：台灣企銀南京東路分行 金融機構代碼 050-0902　帳號 090-12-095195
  社團法人福和會
  ```

  It goes in the footer of **every** page, in all three locales. Take the ja and
  en wording from `legacy/*JP.html` and `legacy/*EN.html` where they translate
  it; where they do not, keep the Chinese under `lang="zh-Hant"`. The address and
  the account number are never translated. Make the phone a `tel:` link and the
  e-mail a `mailto:` link.

- [x] **Step 6: The social links go in the footer, both of them.** Owner
  decision: **not** in 關於本會. This narrows decision 23, which said the X link
  would sit in 關於本會 beside the publications.
  - Facebook `https://www.facebook.com/FansOfFormosaRepublicanAssociation`
  - X `https://x.com/FRA_Taiwan`
  Plain links, no third-party script, no feed widget.

**Verification:** `npm test`; build; on a day page, the header shows 保守價值 as
current and the tab strip shows 十分鐘知天下 as current.

---

## Task 9: Cut the last ties to the old origin

**Files:**
- Modify: `src/components/Gallery.astro`, `src/lib/site-config.mjs`, `src/lib/publications.ts`, `scripts/prepare-images.mjs`, `docs/decisions.md`

- [x] **Step 1: Remove** the `data-archive` attribute and the full-resolution
  link from the gallery. Galleries keep the 1600 px derivatives in `src/images/`.
- [x] **Step 2:** `ARCHIVE_BASE` stays, used only by `scripts/prepare-images.mjs`
  while the bucket is alive, with a comment saying the build no longer reads it.
  Delete `LEGACY_ORIGIN` once nothing imports it.
- [x] **Step 3: Write the decisions entry** recording what changed today:
  decision 16 reversed on measured grounds, the statements copied in, the
  publications copied in, the gallery originals dropped, and **the warning the
  NPO must act on: the 3.39 GB of original photos exist only on their bucket, so
  they need their own backup before it is shut down.**

**Verification:** `grep -r "fratwn.org" src/` returns only comments and the
image-fetching script.

---

## Task 10: The visual pass

**Files:**
- Modify: `src/styles/base.css` and the components that fall short

- [x] **Step 1: Look at every page type** in the built site: home, 保守價值,
  左右大測驗, 十分鐘知天下 index, a day page, 關於本會 and its two tabs, a section
  listing, a year archive, an event page, an article page.
- [x] **Step 2: List what does not match** the approved patterns — the one-row
  header with the current-section marker, the tab strip, `.section-label`,
  gutters and hairlines — then fix those, in one commit per page type.
- [x] **Step 3: Check both widths** for each page, narrow (360 px) and wide
  (1280 px), since the header and the tab strips change shape at 720 px.

**Verification:** a short list in the task report saying, per page type, what was
wrong and what it looks like now.

---

## Task 10b: the owner's changes after the visual pass

Owner decisions, 2026-09-21, from the Task 10 report.

- [x] **Step 1: The header marks the section on an event page, and every page
  below the top level gets a breadcrumb.** Today an event page lights nothing in
  the header, because an event's section lives in its `event.yaml`, not in its
  path. Pass the section into the layout.

  The breadcrumb goes on **every page that is not a top-level page**: event
  pages, year archives, the 關於本會 tabs, 左右大測驗, 十分鐘知天下 and its year
  and day pages, and the article pages. Build the labels from the tables that
  already exist (`site-nav.ts`, `about-tabs.ts`, `values-tabs.ts`) so the
  breadcrumb and the navigation can never disagree. Mark it up as an ordered
  list inside `<nav aria-label>`, with the current page as plain text, not a
  link.

  Examples:
  ```
  首頁 › 國內活動 › 2023 › 福和會2023國安論壇
  首頁 › 保守價值 › 十分鐘知天下 › 2026 › 2026年8月10日
  首頁 › 關於本會 › 福和會成員
  ```

- [x] **Step 2: 十分鐘知天下 becomes one page per year.** At 360 px the index is
  about 64,000 px tall, because 2,088 dates fall into one column.
  - `/{locale}/daily-news/{YYYY}/` — one year, with the year navigation.
  - `/{locale}/daily-news/` — the newest year, plus the year navigation, the way
    a section landing page already works.
  - Day pages keep `/{locale}/daily-news/{YYYY-MM-DD}/`. A four-digit segment is
    a year and a full date is a day; both can live in one route file.
  - `DailyNews.html` and `DailyNews{2020…2025}.html` redirect to the right year.

- [x] **Step 3: Screenshots for the owner, no code change.** They want to see the
  heading question before deciding. Render these at 1280 px and 360 px and save
  the PNGs: `conservative-values/`, `left-or-right/`, `daily-news/`, `about/`,
  `about/roster/`, `about/publications/`. Put them in one folder and report the
  paths. Do not change any heading.

- [x] **Step 4: Record the repeated press-link labels as an open question.** The
  owner wants them left alone until they ask 福和會. 35 event files end their
  prose with plain-text labels — 直播連結, 民視新聞網報導 — that also appear as
  real links from `event.yaml`. Write `docs/open-questions.md` Q6 with: what it
  is, why it happens (the old site made the label itself the link; the migration
  moved the URL into `event.yaml` and left the text), the full list of affected
  files with a count each, and the one-line change to
  `scripts/migrate-legacy.mjs` that would remove them if 福和會 agrees.

---

## Task 10c: one heading rule for the tabbed pages

Owner decision, 2026-09-22, after looking at the Task 10b screenshots. Recorded
in full as [decision 29](../../decisions.md).

**Files:**
- Modify: `src/pages/[locale]/[page].astro`, `src/pages/[locale]/about/roster.astro`,
  `src/pages/[locale]/about/publications.astro`, `src/components/Roster.astro`,
  `src/components/Publications.astro`, `src/content/pages/about/*.md`,
  `src/styles/base.css`, `tests/about-tabs.test.ts`, `docs/decisions.md`

- [x] **Step 1: Remove the section eyebrow above the tab strip.** 關於本會
  printed 關於本會 as an 11 px `.section-label` above its strip and 保守價值
  printed nothing, so one construct looked like two. The header's
  current-section marker, the breadcrumb and the strip's `aria-label` all name
  the section already.
- [x] **Step 2: Every tabbed page carries its own title at 26 px, weight 600,
  ink.** The same size `.event h1` and `.day-date` already use. One `h1` per
  page, read from the tab table so the tab and the heading cannot disagree.
- [x] **Step 3: All six pages.** 關於本會 (大事紀), 福和會成員, 出版品 changed;
  保守價值, 左右大測驗, 十分鐘知天下 already had it and were not touched.
- [x] **Step 4: Screenshots** at 1280 px and 360 px, before and after.

**Verification:** `npm test` green, including the rewritten About-tab
assertions; the six built pages each hold exactly one `h1` and no
`class="section-label"`.

---

## Task 11: Close the coverage test and write the launch note

**Files:**
- Modify: `tests/coverage.test.ts`, `docs/coverage-report.md`, `docs/migration-report.md`, `README.md`
- Create: `docs/launch-checklist.md`

- [x] **Step 1: Make the test strict.** Every legacy item must be covered. The
  only allowed exceptions are the day pages the old site itself no longer serves,
  listed by date with their HTTP status, from Task 5's report.
  `KNOWN_LOSSES` in `scripts/build-coverage-inventory.mjs` holds one date,
  `2025-10-29`, with its reason. `tests/coverage.test.ts` pins the list key by
  key, so it cannot grow without a person editing the test.
- [x] **Step 2: Assert zero links** to `www.fratwn.org` in the built output.
  `builtOutputLinks()` reads every HTML, XML, CSS, JS, JSON, SVG and text file
  in `dist/`: 8,703 files, 0 hits. The source scan was widened from
  `src/content` + `src/lib` to all of `src/`, and now reads `.astro` and `.css`
  too.
- [x] **Step 2b: The 22 year archives that had no redirect.** Found while
  writing the checklist. `DomesticEN2018–2021`, `DomesticJP2018–2021`,
  `International{2019–2025}EN`, `International{2019,2021–2025}JP` and
  `International2025.html` are live on the old site and were missing from
  `legacy-map.ts`. `LEGACY_PATHS` goes from 2,134 to 2,156.
- [x] **Step 3: The launch checklist**, in plain language for the owner: what to
  back up before the switch (the 3.39 GB of originals), what the redirects cover,
  and what to check after the DNS change. `docs/launch-checklist.md`.
- [x] **Step 4: Update `README.md`** — the new collections, the new scripts, and
  the fact that the day-page snapshot in `legacy/daily/` is the source for
  re-extraction.

**Verification:** `npm test` (721) and `npm run test:tz` green; the coverage
report shows 1 known loss, 0 unexplained gaps and 0 old-origin links; tracked
content 306 MB, under the 400 MB budget.

---

## After this plan

Three more rounds of owner changes followed, on 2026-09-23, 2026-09-25 and
2026-09-27. They are not tasks here; they are recorded as decisions, with the
reasoning and the evidence:

| Decision | What changed |
|---|---|
| 30 | 保守價值 gets a hero; the first tab is renamed 保守觀點; the 十分鐘知天下 card leaves the opinion list |
| 31 | Every 保守價值 page introduces itself with its own hero; the section's URLs nest under `conservative-values/` |
| 32 | The slogan goes back to 關於本會, where the legacy site had it; 保守價值 gets its own name back as its title |

The final state of the site, and what still waits on 福和會, are in
[`../../launch-checklist.md`](../../launch-checklist.md) and
[`../../open-questions.md`](../../open-questions.md).
