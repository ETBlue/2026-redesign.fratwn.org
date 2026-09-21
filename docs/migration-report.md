# Migration report

Generated from 21 legacy files.

**Events written: 54**

## Per-source counts

- `legacy/Domestic.html` → 5 events (zh-tw)
- `legacy/DomesticEN.html` → 4 events (en)
- `legacy/DomesticJP.html` → 3 events (ja)
- `legacy/International.html` → 3 events (zh-tw)
- `legacy/InternationalEN.html` → 2 events (en)
- `legacy/InternationalJP.html` → 2 events (ja)
- `legacy/Domestic2018.html` → 1 events (zh-tw)
- `legacy/Domestic2019.html` → 4 events (zh-tw)
- `legacy/Domestic2020.html` → 6 events (zh-tw)
- `legacy/Domestic2021.html` → 3 events (zh-tw)
- `legacy/Domestic2022.html` → 5 events (zh-tw)
- `legacy/Domestic2023.html` → 5 events (zh-tw)
- `legacy/Domestic2024.html` → 6 events (zh-tw)
- `legacy/Domestic2025.html` → 7 events (zh-tw)
- `legacy/International2019.html` → 1 events (zh-tw)
- `legacy/International2020.html` → 1 events (zh-tw)
- `legacy/International2021.html` → 4 events (zh-tw)
- `legacy/International2022.html` → 1 events (zh-tw)
- `legacy/International2023.html` → 1 events (zh-tw)
- `legacy/International2024.html` → 2 events (zh-tw)
- `legacy/International2020JP.html` → 1 events (ja)

## Legacy id aliases

- `#20230413` → `20230701`
- `#20230803` → `20230801`
- `#20230829` → `20230824`
- `#2026041113` → `20260411-2`
- `#20251018-2` → `20251018`
- `#20251018-1` → `20251018-2`

## Translations that could not be matched to a Chinese event

_None._

## Events whose duplicate copies disagreed

- `20250106` — the desktop and mobile copies differ; the first was kept. Check it.
- `20200711` — the desktop and mobile copies differ; the first was kept. Check it.
- `20210105` — the desktop and mobile copies differ; the first was kept. Check it.
- `20220302` — the desktop and mobile copies differ; the first was kept. Check it.
- `20230701` — the desktop and mobile copies differ; the first was kept. Check it.
- `20191214` — the desktop and mobile copies differ; the first was kept. Check it.
- `20210625` — the desktop and mobile copies differ; the first was kept. Check it.
- `20220127` — the desktop and mobile copies differ; the first was kept. Check it.
- `20240712` — the desktop and mobile copies differ; the first was kept. Check it.

---

## Repository size (acceptance criterion 7: under 400 MB)

Measured 2026-08-14, at commit `1ebd6d8`.

| | |
|---|---|
| Tracked working tree | 164 MB across 1,418 files |
| `.git` | 163 MB |
| GitHub's own measure of the repository | **158 MB** |
| `src/images/` | 161 MB, 1,088 derivatives |
| `legacy/` snapshot | 1.6 MB |
| `dist/` (build output, untracked) | 184 MB |

Comfortably inside the 400 MB criterion and far below the 1 GB GitHub Pages
soft limit. Nearly all of it is `src/images/`: 1,088 web-sized derivatives at a
1600 px longest edge, the largest being 588 KB. Full-resolution originals stay
on S3 and are reachable from any rendered gallery through the `data-archive`
attribute.

The headroom matters because it is what makes the daily-news decision
reversible. Migrating those 2,088 day pages and their images in full — rejected
as decision 16 — would have been the one change capable of pushing this past
the limit.

### After the 16 publication PDFs were copied in (Task 2)

Measured 2026-09-21. Decision 18 says the old origin is shut down at launch, so
the PDFs the About page linked there are now files in this repository.

| | Before | After |
|---|---|---|
| Tracked working tree | 161 MiB, 1,430 files | 237 MiB, 1,446 files |
| `src/assets/publications/` | — | 75.7 MiB, 16 files |
| `.git` | 164 MB | 164 MB before the commit |

Still inside the 400 MB criterion, with about 160 MB of room left.

## 十分鐘知天下 — the 2,087 day pages (Task 6)

Written by `scripts/extract-daily-news-days.mjs` (`npm run daily-news:days`) from
the snapshot in `legacy/daily/`. One file per day:
`src/content/daily-news/days/{YYYY}/{YYYYMMDD}.yaml`.

### What was written

| | Count |
|---|---|
| Days written | 2,087 |
| News items | 65,593 |
| Items with a source link | 60,690 (92.5%) |
| Items flagged `focus: true` | 8,772 |
| Pages that parsed to nothing | 0 |
| Size on disk | 16.3 MiB of YAML |

The index lists 2,088 dates. 2025-10-29 is the one with no file: the old site
answers 200 for it with a 140-byte stub, so there was never a page to extract.
It is the single allowed exception in `docs/coverage-report.md`, where the
`day-index` row reads 2,088 on the old site, 2,087 in the redesign, 1 missing.

Largest day: **2021-02-13**, 68 items — a page covering 12–14 February at once.
Smallest day: **2021-06-27** and **2021-07-27**, 4 items each.

### Per year

| Year | Days | Items | With a source link | Unmatched 焦點 |
|---|---|---|---|---|
| 2020 | 49 | 1,026 | 0 (0%) | 50 |
| 2021 | 356 | 12,467 | 9,431 (75.6%) | 142 |
| 2022 | 365 | 12,765 | 12,548 (98.3%) | 146 |
| 2023 | 365 | 11,745 | 11,607 (98.8%) | 105 |
| 2024 | 366 | 10,805 | 10,477 (97.0%) | 110 |
| 2025 | 364 | 11,737 | 11,628 (99.1%) | 89 |
| 2026 | 222 | 5,048 | 4,999 (99.0%) | 49 |

Source links start in 2021, not in 2023 as the spec's §3 estimated and not in
2024. No 2020 page has one. 2021 gains them part-way through the year: 239 of
its 356 pages carry at least one.

### 焦點 folded into the list (decision 20)

The old page prints about four highlights under 焦點, then prints the same
sentences again under 分區. Here each item is stored once and a highlight is a
flag on that one record.

| | Count |
|---|---|
| 焦點 entries in total | 8,340 |
| Folded onto an item that already existed | 7,649 (91.7%) |
| Kept as an item of their own | **691** (8.3%) |

The 691 are entries whose wording appears nowhere under 分區. Most are 2020–2022
editorial summaries — the editors wrote a comment on the day rather than quoting
an item. They are **not dropped**. Each becomes an item with no `region` and
`focus: true`, so it still renders, and the count is printed here so the loss
stays visible.

Matching is equality on the text after whitespace and the trailing full stop are
removed. Four rules, in order:

1. the item's own text — the modern shape, a verbatim copy;
2. a whole country block, joined — a 2020 highlight often quotes one;
3. the item's text after the country name is deleted from the entry — 分區 says
   葉門 · 阿聯撤出所有殘餘部隊, 焦點 says 阿聯撤出所有葉門殘餘部隊;
4. an entry that joins several items with `；`, where **every** part matches one
   of the rules above.

Nothing partial is accepted. A prefix or similarity match would flag the wrong
record, which is worse than not matching at all.

44 items across the whole archive had a text that already appeared earlier that
day — the old page repeated one story under two world regions. The first record
wins and keeps whichever source link and focus flag the pair had between them.

### What the old HTML does that the plan did not predict

| Finding | Effect |
|---|---|
| No 2020 page prints the word 分區, and nor do 37 pages of January–February 2021 — but all 86 still have the four region banners and the bold country labels. | The parser keys on the banner images and the `<b>` country labels, never on the 分區 heading. |
| Source links start in 2021, not 2023 or 2024. | `href` is optional and is read from the `<abbr title="原始新聞連結">` inside the anchor, never from the href itself. In 2020–2021 the only other outbound link is the association's own Facebook page. |
| One `<div>` holds several stories, separated by `<br><br>`. | Each becomes its own record, so 印度's three stories on 2020-12-31 are three items, not one paragraph. |
| A country label applies to the items that follow it until the next label. | 2026-08-10 prints `<b>美國</b>` once and two stories under it; both get `region: 美國`. |
| Some pages cover more than one calendar day. 2021-02-13 is headed `2月12-14日`. | The date comes from the filename, as the index does. The page text is stored as it is. |
| The 焦點 region marker changes form: `&#127757` inside a `<b>`, or an `<img alt="印太">`. 2021 is split — 193 files use the entity, 162 use the image, **none use both**, and `20211217.html` has no marker at all. | Neither form is stored. The world region is not part of the content model; `region` is the country. A parser that needed the marker would have failed on 2021-12-17. |
| The entities are written `&#127757` with **no closing semicolon**. | Both spellings are stripped, so the result does not depend on how the HTML parser reads them. |

## 十分鐘知天下 — the world region, and two defects it uncovered (Task 6b)

The owner asked for the day page to group by world region. So each item now
carries `area` as well as `region`:

| Field | What it holds | What the page does with it |
|---|---|---|
| `area` | the world region: 印太, 歐俄, 美洲, 亞非 | groups on it, one heading per group |
| `region` | the country: 日本, 德國, 葉門 | prints it on each row |

`area` comes from the banner image that opens each block. All 8,348 banners in
the archive spell their `alt` the same way — `福和會十分鐘知天下每日國際新聞` plus
one of the four names — with no variation on any of the 2,087 pages. The name is
read from the `alt` and then checked against the image filename; a page where the
two disagreed would stop the extraction rather than be guessed at.

### Items per area

| Area | Items |
|---|---|
| 印太 | 20,366 |
| 歐俄 | 16,481 |
| 亞非 | 16,352 |
| 美洲 | 12,266 |
| no area | 128 |
| **Total** | **65,593** |

**Every 分區 item has an area.** All 128 without one are 焦點 highlights that
matched no regional item, on days where the highlight's own marker could not be
read: 50 in 2020 and 78 in 2021. No page from 2022 on has one.

The 2020 marker is a numeric entity, and it is deliberately not read. The old
page's own HTML comment says why:

```
#127757 = 歐俄亞非
#127758 = 美州
#127759 = 印太
```

`&#127757` stands for two of the four areas at once, so there is no single `area`
it could become. The 2021-onwards marker is an `<img alt="印太">`, which is
exact, and 566 unmatched highlights take their area from it.

### Two defects this uncovered

Adding `area` meant looking at every page's markers, and that found two pages
where the old extraction lost or invented content. Both are fixed.

**1. A stray `<p>` swallowed a whole day.** `20251010.html` has an unclosed `<p>`
at the end of its 焦點 block. Any HTML parser then nests the rest of the page —
the 分區 heading, all four region sections and the footer — inside the 焦點
`<div>`. The extractor skipped that whole container as "the highlights", so the
day came out as **9 records**: three real highlights, four whole region sections
run together as one sentence each, and the association's phone number, e-mail and
bank account number stored as if they were news.

The fix describes what a highlight looks like instead of assuming the container
holds only highlights. A highlight has text and at most a marker — a `<b>` with
nothing in it but a globe, or an `<img>`. Reading stops at the first child with
words in a `<b>`, or a `<section>`, `<footer>` or banner. 2025-10-10 now has
**56 items**, 55 of them with a source link, and no footer text.

**2. Seventeen pages stored punctuation as news.** Sixteen pages leave a stray
`。`, `｢` or `｢｢` in the markup where an item should be, and `20250403.html` has
four 焦點 entries whose entire content is `。`. Each was stored as an item. They
are now dropped: an entry with no letter, digit or Chinese character in it is not
news.

**A third, smaller one.** `20210331.html` writes `&#1277589` — a typo for
`&#127758`, with a stray 9. That number is outside Unicode, so the parser returns
U+FFFD. The broken character sat at the front of the highlight's text, so the
highlight did not match its 分區 item and was stored a second time. U+FFFD is now
stripped with the globes, and the highlight folds onto the real 巴基斯坦 item.

### What changed in the written files

18 of the 2,087 day files changed. 2,069 gained only the `area` field.

| Day | Items before | Items after | Why |
|---|---|---|---|
| 2025-10-10 | 9 | 56 | the stray `<p>`, above |
| 2021-03-31 | 30 | 29 | the broken marker; the highlight now folds instead of duplicating |
| 16 other days | *n* | *n* − 1 | one punctuation-only item dropped from each |

No text, country, source link, focus flag or item order changed anywhere else.

### Two things a component has to handle

| | |
|---|---|
| An item can have an `area` but no `region`. | The old page sometimes prints text straight under a banner, before any country label. 2024-01-11 and 2026-07-10 each have one. A row must render without a country. |
| Areas are not one unbroken run per day. | The 分區 items of one area always are. But an unmatched highlight is appended at the end, keeping the 分區 order untouched, and its area can be one that already appeared. 2025-10-10 has four areas over five runs. Group on `area`; do not split on runs. |

## 十分鐘知天下 — the pages themselves (Task 7)

The day pages, the index that links to them, and the redirect stubs.

### Routes

| Route | Pages | What it is |
|---|---:|---|
| `/{locale}/daily-news/{YYYY-MM-DD}/` | 6,261 | one day, in all three locales — 2,087 days x 3 |
| `/{locale}/daily-news/` | 3 | the archive index, unchanged in shape |
| `/{YYYYMMDD}.html` | 587 | redirect stub, the old root-level URL |
| `/{YYYY}news/{YYYYMMDD}.html` | 1,501 | redirect stub, the old yearly URL |

The URL is the date alone. A day page has no title, so there is no slug half to
add (decision 22).

### What the build does now

| | Before Task 7 | After Task 7 |
|---|---:|---:|
| Pages Astro reports | 259 | 6,520 |
| `.html` files in `dist/` | 298 | 8,647 |
| Build time | 4.00 s | 7.48 s |
| `dist/` in bytes | 259.3 MB | 380.1 MB |

Both builds were run on the same machine with the image cache warm. The "before"
size is the "after" size minus the files this task adds, since nothing else in
`dist/` changed.

The day pages are 120.5 MB of the total, about 19 KB each. They carry no images
of their own: a day page is text and links. The 2,088 redirect stubs add 0.3 MB.

`du -sh dist` says 406 MB rather than 380 MB. That is the file system rounding
8,647 small files up to a 4 KB block each, not extra content.

### The layout

Grouped by `area`, the country printed on each row, highlights marked in place
with a ★. No item is printed twice. 2026-08-10, as text:

```
2026年8月10日

  印太
    南韓     前 SK 海力士員工…洩露 CMOS 影像感測器等核心技術機密…   ↗
    中國     快時尚巨頭 Shein…最終回流中國。                     ↗ ★
    印尼     印尼布羅莫火山山火擴大官方全面關閉景區通道。            ↗

  歐俄
    德國     …德國對中國出口大幅衰退，致使兩國貿易逆差擴大至 550 億歐元。 ↗ ★
    俄羅斯   烏克蘭警告俄羅斯計畫部署高達 5 萬名北韓軍隊。           ↗
    …
```

Three rules the component follows, and why:

| Rule | Why |
|---|---|
| Group on `area`, in the fixed order 印太, 歐俄, 美洲, 亞非. | An unmatched highlight is appended at the end of the list, so an area can arrive in two runs. 2025-10-10 has four areas over five runs; splitting on runs would print 印太 twice. |
| A row renders without a country. | Some items have an `area` but no `region`. |
| The items with no `area` form one last group, with no heading. | 128 items across the archive, all 2020 and 2021 highlights whose own marker could not be read. They are printed, not dropped. |

Previous and next come from the list of days that **have a page**, not from the
calendar. 2025-10-28's next day is 2025-10-30, because 2025-10-29 has no page.

### The old URLs

2,088 redirect stubs, each at the exact spelling the old site used. Which of the
two shapes a day used is read off the old index pages and written to
`src/lib/daily-news-index.json` by `scripts/extract-daily-news.mjs`, so
`src/lib/legacy-map.ts` can build the table without reading YAML.

2025-10-29 is the one stub that does not point at a day page. It points at the
archive index, because the old site never served a page for that date.

The day stubs do **not** carry the `#anchor` script the section stubs carry. No
day page ever had a fragment, and the script embeds the whole event-anchor
table: a day stub is 494 bytes, a section stub 4,371. On 2,088 files that is
about 8 MB saved.

### Still pointing at the old origin

`grep -rl "www.fratwn.org" dist/` finds 162 files, 2,535 occurrences. Every one
is a `data-archive` attribute on a gallery photo — not a link, not an `href` or
`src`, and none of them on a daily-news page. Task 9 Step 1 removes them.

One thing this task did not clear: `src/content/daily-news/archive.yaml` still
stores 2,088 `href` values on the old origin. Nothing renders them any more —
the index builds its links from the date, and the stubs read the legacy path
from `daily-news-index.json`, which carries no origin. Dropping the field means
changing `dailyNewsSchema` and about twelve assertions in
`tests/daily-news.test.ts`, so it belongs with Task 9.
