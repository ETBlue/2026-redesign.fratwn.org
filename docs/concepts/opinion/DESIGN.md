# 頭版 The Front Page — design notes

> **Note, 2026-12-20:** this option was renamed from 觀點 to **頭版** (The Front Page). The folder `docs/concepts/opinion/` and the file names do not change. 「福和觀點」 is still the name of the NPO's column.

## Idea

The site is built like a Taiwanese newspaper. The front page leads with news:
the NPO's events. The NPO's weekly column, 福和觀點, sits beside the lead as a
side column, the way an opinion column sits beside the news. Events are the
NPO's main work, so they get the photos and the space. The column is still
shown with care (265 of the 268 TW Mandarin pieces by 林逸民 ran on a Tuesday,
most on 自由時報's 自由廣場 page), but it is second.

## Home page, top to bottom

1. NPO bar (current logo, "FRA Taiwan"), then the masthead 「福和會」 with the F mark.
2. Navigation: 首頁, 活動, 福和觀點, 作者, 十分鐘知天下, 關於本會, 媒體聯絡.
3. Lead event: 福和會2026民防聯合演訓. Vertical headline on the right, a large
   color photo, the first paragraphs of the NPO's own report, a small fact list
   (date, place, who took part) and links to media reports.
4. Beside the lead, on the left: the 福和觀點 column. One small halftone picture,
   the newest 5 pieces (date, title, paper), a thin week strip, one line about
   the main writer, and a link to the full list on `writer.html`.
5. 本會活動: two bands of news items (photo, headline, first sentence of the
   report, date). 國內 has 8 items in 4 columns. 國際交流 has 1 large item and 4 small.
6. Events by the numbers: one mark per event, one row per year since 2018,
   with a fold-out list of all 56 events. All counted from `shared.json`.
7. 十分鐘知天下 as short briefs, then 關於福和會, 媒體聯絡 and the footer.

On a phone the order is the same. The lead headline runs across, above a
full-width photo, and the column's picture is hidden. `en.html` and `ja.html`
use the same structure. Their lead is the 2025 exercise, because it is the
newest large event with the NPO's own English and Japanese report. They list
only events that have the NPO's own translated report.

Event report texts are read from `src/content/events/<dir>/` at build time.
Only the 2025 exercise has its own page (`event.html`) in this concept.

## Type

| Role | Font | Sizes (1440 / 390) | Weights |
|---|---|---|---|
| Masthead, headlines (TW) | Noto Serif TC | masthead 112 / 52 px, lead headline up to 76 px vertical (38 px across on a phone), h2 40 / 28 px, news headline 20 px | 900, 700 |
| Lists, labels, meta (TW) | Noto Sans TC | 15–17 px | 400, 500, 700 |
| Latin text and numbers | Newsreader | body 19 px, headlines 56 / 34 px, big numbers 96 / 56 px | 400, 600, 800 |
| Japanese blocks | Noto Serif JP | body 16 px | 400, 700 |

The lead headline is set vertically (`writing-mode: vertical-rl`), as on the
front of a Taiwanese paper. Only the lead on the home page and the name on the
writer page are vertical. All other text runs across. Below 600 px the lead
headline also runs across, so the photo can use the full width.

## Color

| Name | Hex | Use |
|---|---|---|
| Ink | `#000000` | Text, rules, the week marks |
| Paper | `#FFFFFF` | Page background |
| Grey | `#595959` | Dates, sources, roles (7.0:1 on Paper) |
| Rule grey | `#BDBDBD` | Thin rules between list rows (decoration only) |
| Empty mark | `#8C8C8C` | Weeks with no piece in the week record (3.3:1 on Paper, because the gaps carry meaning) |
| Seal red | `#C81E1E` | The one signal color: the F mark, the latest event and the latest week, "示意" tags, focus rings on Paper (5.8:1) |

Body text is Ink on Paper: 21:1. On Ink (black) sections the text is Paper and
the focus ring is Paper (21:1). Seal red is never used for small text on Ink.
Opinion pictures are printed in greyscale with a dot screen, so the page stays
black and white. Event photos keep their color: they are news photos.

## Grid and spacing

- 1440 px: 12 columns, 1296 px wide, 24 px gutters, 72 px side margins. Column
  rules are real 1 px black lines between story blocks, not decoration.
- 1024 px: 40 px margins. The column moves under the lead (heading on the left, list on the right). News items go to 2 columns.
- 768 px: 32 px margins. The lead text and its fact list stack.
- 390 px: 4 columns, 20 px margins, 16 px gutters. News items are a small photo with the headline beside it.
- Spacing steps: 4, 8, 16, 24, 40, 64, 104 px.

## Signature element: the record

One mark for one real thing, in rows by year. A filled mark is black, the
latest one is Seal red. On the home page the record counts events, because
events lead the page. On the writer page it counts weeks with a piece.

| Page | How it shows |
|---|---|
| Home, English, Japanese | Events: one square per event, one row per year since 2018. Black is an event in Taiwan, a white square with a black edge is an international exchange, red is the latest. |
| Home, column block | Weeks: one thin strip, 2021 to now, one bar per week with a piece. |
| Writer | Weeks: one long strip, with the byline roles marked under it as printed. |
| Event, Day | Not shown. |

## Motion

One moment only: on the home page the event marks fill in, in order, and on
the writer page the week marks do the same. The photo viewer on the event page opens with a short fade.
With `prefers-reduced-motion: reduce`, the marks are drawn at once and the
viewer opens without a fade.

## Logo idea

A newspaper masthead 「福和會」 in Noto Serif TC 900, plus a small mark: a white
serif F, for FRA, in a Seal red square. The F is drawn as a path, so it looks
the same with any font. It has a thick stem, thin arms that end in wedge
beaks, and bracketed serifs, so it sits with the masthead type. A thin white
inner rule makes it read as a printed seal. Below 28 px the rule is left out
and the letter is drawn larger, so it still reads at 16 px. It works on white
and on black. It is not built from square blocks, on purpose, so it cannot be
mixed up with the logo of a news app that uses a block F on red.

The masthead used to say 「福和觀點」. With events leading the page, that name
would tell a new reader that the whole site is the column. So the paper's name
is now 「福和會」 and 「福和觀點」 is the name of the column inside it. The NPO
keeps its current logo (`src/images/FRAlogo.png`), shown with "FRA Taiwan" in a
bar above the masthead on every page and in the footer.

The mark is in `build/mark.mjs`. The ruled version:

```svg
<svg viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="福和會">
  <rect width="32" height="32" fill="#C81E1E"/>
  <rect x="2.75" y="2.75" width="26.5" height="26.5" fill="none" stroke="#fff" stroke-width=".9"/>
  <path fill="#fff" transform="translate(16 16) scale(1.08) translate(-16.1 -16)" d="M8.2 7.4H23.7L24 13.6H23.2C22.7 11.2 21.5 9.5 19 9.4H16.9V14.9H17.7C19.1 14.9 19.8 14 20.1 12.3H20.9V19.5H20.1C19.8 17.8 19.1 16.9 17.7 16.9H16.9V21.4C16.9 22.9 17.5 23.5 19 23.6L20.1 23.7V24.6H8.2V23.7L9.1 23.6C10.5 23.5 11.1 22.9 11.1 21.4V10.6C11.1 9.1 10.5 8.5 9.1 8.4L8.2 8.3Z"/>
</svg>
```

## Build

`node docs/concepts/opinion/build/build.mjs` writes the six pages from
`docs/concepts/data/shared.json` and `docs/concepts/data/opinion-authors.json`, and reads
event report texts from `src/content/events/`. Alt texts
are in `build/alts.mjs`, written after looking at each photo.

## Topics

The opinion data has no topic field. The topic groups are our own proposal
(示意), made from words in the titles (`build/data.mjs`). Each piece is in one
group. They now appear only as a filter on `writer.html`. The guest writers
table also moved from the home page to `writer.html`.

The source file src/content/opinions/en.yaml lists one piece twice; the concept removes the duplicate.
