# 光譜 The Spectrum — design notes

## Idea

In Taiwan's public discussion, one place on the spectrum is often empty:
conservative values. 福和會 is a civic association (社團法人) that speaks for
these values. It is the piece that fits that place.
The pages talk about values in public discussion. They make no statement about parties.

Where it comes from: 福和會's own quiz page opens with 「台灣長年來政治只分藍綠，
不像歐美主要國家分左右」, and its 保守價值 page says that major democracies
(the UK, Japan, the US) all have a conservative party. The phrase "the missing
piece" is our own short name for this idea. We use it as the design idea
and in supporting text only. It is not a slogan and it is not quoted.

Tone rule: the pages say what is missing. They never say who is wrong, and they
name no party in Taiwan. The NPO's own sentences about conservative parties
abroad stay as quotes with their source. Our own lines never put 福和會 in a
party's place: the Taiwan slot in the country chart is labelled
「公共討論裡常空著」 / "often empty in public debate", not "still empty".

## Type

| Use | Font | Size (1440 / 390) | Weight |
|---|---|---|---|
| TW Mandarin headline | Noto Sans TC | 150 / 82 px, line-height 1.02 | 900 |
| TW Mandarin section heading | Noto Sans TC | 53 / 32 px | 900 |
| TW Mandarin body | Noto Sans TC | 17 / 16 px, line-height 1.85 | 400, 700 for the source's own bold words |
| Latin and numbers | Archivo (variable width) | dates 22–40 px at width 112; English headline 104 / 44 px at width 118 | 400–800 |
| Japanese (event page text) | Noto Sans JP | 16 px | 400 |

The scale is a perfect fourth (×1.333) from 17 px. Both fonts are from Google
Fonts under the SIL Open Font License.

## Color

| Name | Hex | Use |
|---|---|---|
| Paper | `#F1F2EE` | Page background |
| Ink | `#1C2126` | Text, dark sections |
| Ink 2 | `#4D555D` | Second-level text (6.7:1 on Paper) |
| Gold | `#E0A21C` | The missing piece. Fills only, never text on Paper |
| Gold ink | `#7F5500` | Gold-family text and links on Paper (5.8:1) |
| Steel d0–d5 | `#DDE0E2` `#C4C9CD` `#A4ABB1` `#828A91` `#5B646C` `#343B42` | The spectrum bars: light in the middle (d0), dark at both ends (d5) |
| Mist | `#B9BFC4` | Second-level text on Ink (8.7:1) |

Body text: Ink on Paper is 14.4:1. Paper on Ink is 14.4:1. Ink on Gold is 7.2:1.

The spectrum has no party colors on purpose. Blue, green, red, white and yellow
are all party colors in Taiwan, so the bars are neutral steel, and the only hue
on the site is the gold piece.

## Grid and spacing

- 1440 px: content width 1312 px (64 px margins). The hero uses an 11-column grid
  with a 6 px gap, the same as the spectrum bars, so the text column starts
  exactly under the gold piece. Other sections use 12 columns, 24 px gutter.
- 390 px: 20 px margins, one column, 16 px gutter. The band keeps all 11 bars.
- Vertical rhythm: 8 px base. Sections are 128 px apart at 1440, 72 px at 390.

## Signature element: the spectrum with one gap

Eleven bars, neutral steel. Bar 8 (right of center) is an empty slot with a
dashed outline. The gold piece floats above the slot.

| Page | How it shows |
|---|---|
| Home | Full hero band; the piece carries 保守價值 in vertical type. The country comparison shows three gold places and one empty place. The short quiz moves a marker along the band, and "mostly right" lands on the gold piece. In 本會工作, the five areas of work are stacked into the empty place. |
| Event | A band of 56 ticks, one for each 福和會 event since 2018. This event is the gold tick. |
| Day | A band of 30 bars, one per news item, in one shade with gaps between the four areas (steel shades mean left/right, so they are not used here). It works as the page's index. |
| English | The same hero band, English slogan. The quiz is TW Mandarin only, so this page links to it and shows the Left-Right Forum instead. |
| Quiz | A dock of 12 cells fills as you answer (left answers step up, right answers step down in gold). The result is a marker on the same band as the hero. The gold piece is where conservative values sit; the two ends are the radical extremes, which the value points reject (反對激進與顛覆). So all-right answers land on the gold piece, and all-left answers land at the mirror place left of the middle. |
| Every page | The logo mark only. Round 4 removed the top and footer strips, the grey ticks in the recent-events list, the gold tabs on the work headings and the quiz title band. The bars now appear only where they show a position or a count: the hero, the work band, the quiz meter and dock, the event timeline and the daily news count. |

## Motion

One moment on page load (home and English only): the bars rise in order from
left to right, then the gold piece drops to its place over the slot. In the quiz,
the marker slides when you answer. With `prefers-reduced-motion: reduce`, there
is no animation; every element is in its final place from the start.

## Logo idea

The mark: one ink block with a square notch cut into its top, and one gold
square of the same size just above it. The gold square is the piece that fits
the gap. I drew three options (a notch block, a notched bar, a slot between two
halves) and checked each at 32 and 16 px. This one stayed clearest at 16 px. It reads at 16 px. The current globe logo
(`src/images/FRAlogo.png`) still works: it is shown in the footer as a circle on
Ink, and its blue and green stay away from the gold.

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="80" height="80" role="img" aria-label="福和會 mark idea">
  <path d="M2 18H15V28H25V18H38V36H2Z" fill="#1C2126"/>
  <rect x="15" y="4" width="10" height="10" fill="#E0A21C"/>
</svg>

## Notes for the reviewer

- The quiz has 12 questions, not 15: 5 in 測驗開始 and 7 in 實例應用. Question
  and answer wording is copied from the quiz page. Only the ✌ and ☝ markers are
  removed. The order of the two answers is mixed, and the side shows only after
  the reader picks one.
- The English value points and the English quotes from the quiz and the
  保守價值 page are my translations. They are marked "Translated from TW Mandarin".
- Sample data marked 示意: the
  caption under the country chart, the next event card, the donate button, the bars in the
  country comparison, and the previous/next day links on the day page.
- `build.mjs` writes the five pages from `docs/concepts/data/shared.json`. Edit it
  and run `node docs/concepts/spectrum/build.mjs` rather than editing the HTML by hand.
