# 橋樑 The Bridge — design brief

## Idea

The slogan calls 福和會 「台灣與全球保守價值的聯繫橋樑」. This concept takes that
sentence literally: one brass arch spans the home page, and under it stand three
columns, one for each ally FRA works with: Taiwan, the United States and Japan.

Round 5: each page shows one language. Browser translation is
easy to use, so the pages no longer set three languages side by side.
`index.html` is TW Mandarin, `en.html` English, `ja.html` Japanese. The other
pages (`event.html`, `day.html`, `japan.html`) are TW Mandarin only. Every page
has a switch 中文 · English · 日本語; the current one has `aria-current` and a
dark fill. On a TW-only page, English and 日本語 open the home page in that
language.

It comes from the slogan (`src/lib/slogan.ts`) and from the site's own records of
exchanges: CPAC, J-CPAC, the 2023 visit to Japan, the JFSS war game, the Pompeo
forums and the donations to Japan.

Main audience: international partners (`en.html`, `ja.html`) and Taiwanese
readers (`index.html` and the other pages).

## Type

All three scripts are serif, so no language looks "secondary".

| Script | Font (Google Fonts, SIL OFL) | Use |
|---|---|---|
| TW Mandarin | Noto Serif TC 400 / 600 / 700 | All `zh-Hant` text |
| Japanese | Shippori Mincho 400 / 600 / 700 | All `ja` text. A true Mincho, made for Japanese text |
| Latin | Spectral 300 / 400 / 600, italic 400 | All `en` text and Latin labels |

Scale (1440 px): hero line 62 px (TW), 46 px (JA), 40 px (EN), so the three
blocks have about the same visual weight. Section title 46 px, sub-title 26 px,
body 17 px, small text 13–14 px. In the slogan, lines may break only at phrase
ends (`word-break: keep-all` plus `<wbr>`), so 全球 or 価値観 never split. At 390 px: hero 34 px, section title
30 px, body 16 px. CJK body uses line-height 1.9, Latin 1.6. No all-caps labels.
The `zh` and `ja` font stacks put the CJK font first, so CJK dashes and
punctuation (「——」) use CJK glyphs. Japanese headings use
`font-feature-settings: "palt"`. Country names never break inside a word.

## Color

| Name | Hex | Use |
|---|---|---|
| Ivory | `#F7F5EE` | Page background |
| Ink | `#121C2E` | Text, rules (navy-black) |
| Navy | `#16233B` | The contact block, the lightbox |
| Brass | `#A9842F` | The arch, lines, large numerals only (3.2:1, not for small text) |
| Brass text | `#7D5E1C` | Small brass text on ivory |
| Brass light | `#C9A45A` | Brass on navy |
| Muted | `#4F586A` | Secondary text |
| Rule | `#DCD6C6` | Thin rules |

Contrast: ink on ivory 15.6:1. Muted on ivory 6.6:1. Brass text on ivory 5.5:1.
Ivory on navy 14.4:1. Brass light on navy 6.7:1.

## Grid and spacing

- 1440 px: content 1320 px wide, 60 px side margins. The three-language block is
  three equal columns of 440 px. The column borders are exactly at 1/3 and 2/3,
  so the arch's two hangers land on them. Sections are 160 px apart.
- 390 px: one column, 20 px margins. The three languages stack in the order of
  the page language, each with a small language tag. Sections are 88 px apart.
- 768 px: two columns where it helps (partners, people); the languages stack.

## Signature element: the arch

One brass arch with two hangers, like a tied-arch bridge. The hangers are the
borders between the language columns.

| Page | How the arch shows up |
|---|---|
| `index.html`, `en.html`, `ja.html` | Hero: the slogan in the page language sits under the arch, between the two hangers (h1). Under the deck stand the three alliance columns (Taiwan, the US, Japan); the hangers land on their borders. Below 1100 px the slogan moves under the deck and the hangers hide; below 900 px the columns stack. Round 1–4 text that follows describes the older three-language hero:  Its feet are labelled 台灣 / 台湾 / Taiwan and 全球 / 世界 / Global, the two ends the slogan links. Under the arch: the name in three languages, the founding date, the count of exchanges and countries, and two actions (timeline, contact). Timeline: each exchange is one numbered arch in its own slot, grouped by year, so arches never overlap. Arches above the line: 福和會 went abroad. Arches below: partners came to Taiwan. Height shows the distance to the farthest partner country; a small label gives the number of countries. The rows carry the same numbers. |
| `event.html` | The TW Mandarin title under one low arch. The observers from Japan, the Netherlands, Canada and Ukraine as arches from Taiwan. |
| `day.html` | Each news line pairs the TW Mandarin brief (left) with its Reuters source (right), joined by a brass rule. |
| `japan.html` | A route map: arches from 台北 to 東京, 関西, 札幌 and 大分, one per real exchange, over a simplified coastline (Natural Earth 1:50m, public domain, stored in `build/coast.json`; no map tiles). |

The arch glyph appears only in the hero, the timeline and the route map
headings. Other section titles use a short brass rule, so the arch keeps its
weight.

In the timeline, each exchange is a low, wide arch (at least twice as wide as
tall) in its own numbered slot, grouped by year. Height shows the distance to
the farthest partner country. A small label names the country, or the number
of countries.

A missing translation is shown as a broken arch: a dashed line and the note
「譯文未備」/「翻訳なし」/ "Not translated". The TW Mandarin original is shown in
its place, with `lang="zh-Hant"`.

## Motion

- One moment only: on the home pages the hero arch draws from left to right in
  1.4 s, and the three columns appear in the same order. It is finished before
  2 s.
- User actions: pointing at a timeline row lights its arch, and the reverse. The
  chart is one Tab stop: arrow keys move between arches, the caption under the
  chart names the event, and Enter jumps to its row.
- Also: The
  photo viewer fades in.
- `prefers-reduced-motion: reduce`: nothing moves. The arch is drawn at once.

## Logo idea

A wordmark. One brass line arches from 福和 to FRA. The same arch is the hero
graphic, so the logo and the page say the same thing.

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 312 120" width="312" height="120" role="img" aria-label="福和會 FRA logo idea">
  <path d="M28 58 C 80 -6, 200 -6, 250 58" fill="none" stroke="#A9842F" stroke-width="7" stroke-linecap="round"/>
  <text x="0" y="108" font-family="Noto Serif TC, serif" font-weight="700" font-size="50" fill="#121C2E">福和會</text>
  <text x="172" y="108" font-family="Spectral, serif" font-weight="600" font-size="50" letter-spacing="1" fill="#7D5E1C">FRA</text>
</svg>

Round 2: the two words sit close, FRA is set in the brass text colour, and the
arch is thicker, so the mark still reads as one shape at 48 px high.

**With the current logo.** The arch is a page graphic, not a part of the logo
file. The current globe logo (`src/images/FRAlogo.png`) can sit in the header in
place of the wordmark, and the hero, timeline and route chart do not change.
The footer of every page shows both side by side.

## Data notes

- Text from FRA's site (slogan, event titles and bodies, people, chapter
  excerpts) is shown as it is. Where FRA has no version in a language, the
  TW Mandarin original is shown with a dashed line.
- Every Japanese or English sentence written for this design carries a
  示意 / draft mark: section intros, the hero fact on `ja.html`, partner
  notes and photo captions on `ja.html`, chart legends and notes, the
  contact request, notes about missing translations, the day-page notes, the
  role lines of 「見過面的人」 on `japan.html`, and the footer notes. One mark
  may cover a whole list. Short Japanese and English headings, menu items and
  labels are also drafts; the hero note and every footer say so. None of
  this is FRA's text, and it needs a native speaker before use.
- The English slogan has no value words. This is FRA's own choice
  (`src/lib/slogan.ts`), so the English hero column shows none and has no
  "not translated" label.
- Gallery alt texts describe only what each photo shows, with names taken
  only from slides in the photo.
- A few plain misspellings in the English people records are corrected at
  build time. The spelling of people's names is never changed.
- Distances on the timeline are rounded great-circle distances from Taipei,
  marked 約 / approx.
- The route map of Japan draws only places that the content names. J-CPAC 2019
  and the 2024 JFSS war game have no city in the content, so they have no line.
- In `src/content/people/`, the English records of 07 (陳永興) and 08 (楊黃美幸)
  are swapped. The pages pair each English name with the right person.

## Build and weight

- `node docs/concepts/bridge/build/build.mjs` writes the six pages from
  `docs/concepts/data/shared.json`. Edit the script, not the HTML.
- Photos load the normal way. The event page shows 12 chosen photos; the
  other 22 sit in a closed "show all" panel with `loading="lazy"`. Each
  gallery frame has the photo's main colour as its background, so a frame is
  never an empty box while its photo loads. The home page is about 0.75 MB of local files, counted with both
  photo sizes.
- Fonts come from Google Fonts with `display=swap`. CJK fonts load in small
  unicode-range slices.

## Alliance columns: sources

The three columns under the arch on the home pages. Each item uses only facts
from the files named. The TW Mandarin lines are short summaries of FRA's text.
All Japanese and English lines, and the Japanese and English titles of
20260411 and 20240413 (FRA has none), are drafts and carry the 示意 mark.

| Column | Date | Item | Source file | Link |
|---|---|---|---|---|
| Taiwan | 2026.04.11 | 「民主之盾：第一島鏈全社會韌性合作」論壇, 台北晶華酒店, experts from the US, Japan, South Korea, the Philippines | `src/content/events/20260411/zh-tw.md`, `event.yaml` | CNA 202604110040 |
| Taiwan | 2025.04.26–27 | 福和會2025民防聯合演訓, 竹山, observers from Japan (大橋秀夫), the Netherlands, Canada, Ukraine | `src/content/events/20250426/` (zh-tw, ja), `docs/concepts/data/shared.json` | `event.html` |
| Taiwan | 2019.12.14 | 「強化日本與台灣策略夥伴關係」國際論壇, co-hosted with 日本保守派聯盟, US/JP/TW speakers | `src/content/events/20191214/zh-tw.md`, `en.md`, `event.yaml` | YouTube p6qIFo0ohDc |
| US | 2025.01.06 | 「邁向世界永久和平：美台的共同使命」論壇, Pompeo's second talk for FRA | `src/content/events/20250106/zh-tw.md`, `event.yaml` | CNA 202501060120; Focus Taiwan 202501060007 on `en.html` |
| US | 2024.05.21 | 「寸步不讓」龐培歐演講暨新書座談, 張榮發基金會, after the inauguration | `src/content/events/20240521/zh-tw.md`, `event.yaml` | CNA 202405210155 |
| US | 2024.04.13 | 台灣關係法45週年福和會論壇, 台大公衛學院, 余茂春 by recorded video | `src/content/events/20240413/zh-tw.md`, `event.yaml` | CNA 202404130246 |
| Japan | 2024.07.12–15 | JFSS 4th 「台灣海峽危機政策模擬」, FRA co-host, 林逸民 led, 小野寺五典 played the Prime Minister | `src/content/events/20240712/zh-tw.md`, `en.md`, `event.yaml` | CNA 202407130224 |
| Japan | 2023.08.24–28 | 福和會2023訪日: 京都, 滋賀, 東京, 高市早苗 and Diet members | `src/content/events/20230824/zh-tw.md` | `japan.html#j-20230824` |
| Japan | 2019.08.31–09.01 | J-CPAC 2019, invited by JCU, 顏慶章 led | `src/content/events/20190831/zh-tw.md`, `en.md`, `ja.md` | `japan.html#j-20190831` |

English names not in the content but used in the drafts: Regent Taipei
(台北晶華酒店), Miles Yu (余茂春), Itsunori Onodera (小野寺五典), Sanae Takaichi
(高市早苗), Shigeru Iwasaki (岩崎茂). FRA's own English names are used where they
exist: Tommy Y. Lin (林逸民), "FRA president Yen" (顏慶章),
Japanese Conservative Union.
