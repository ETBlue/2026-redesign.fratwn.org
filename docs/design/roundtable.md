# 圓桌 / The Round Table

Design option "v1" for the 福和會 (FRA Taiwan) site.

The rules of the design are in the [design guide](guide.md): the short
book to read before you add or change a page. This document is the longer
record of how each part was worked out, as dated notes with the newest
first. Where a note and the guide say the same thing, the guide holds the
rule.

## Note, 2026-12-24 (thirty-fifth): the area globes are teal

The globes of the four world areas have the land in the hue of `--table`.
The original green files, the `?globes=` switch and its tests are removed.
The rule: land in the scheme's teal, no drop shadow.

## Note, 2026-12-24 (thirty-fourth): 大事紀 has no fold

Every entry of every year is on the page. The control 「其餘 N 則」, its
styles and its script part are removed; the checks in `test:phone` and
`test:controls` for the folded form of 大事紀 are removed with it. The rule
by size: a group folds only when it has more than 12 items, so 保守觀點
keeps its control and 大事紀 has none. The page is 5,825 px high at 1440 and
6,937 px at 390.

## Note, 2026-12-24 (thirty-third): one band, lead photographs, 「最新」

- **One head band.** The band had four title sizes and three forms. Now one
  component (`PageBand.astro`) draws it on every page that has a band, with
  one title size. The event lists, the 保守價值 pages and a day of
  十分鐘知天下 changed; the count of an event list moved into the band's line.
- **Lead photographs.** A file that is narrower than its place, or a
  portrait picture, is no longer enlarged and cut. It is shown whole, never
  larger than the file (`leadForm`). Ten event pages changed.
- **「最新」.** The first page of an event section fills up to five events
  from earlier years when the newest year has fewer (`recentEvents`).
- **Grid.** The row of years starts at the grid's left edge (its links have
  no side padding; a gap stands between them). A day of 十分鐘知天下 uses the
  whole grid: the areas stand in two columns.
- **Stacking and controls.** See the rules in section 11 of the guide.

## Note, 2026-12-24 (thirty-second): 十分鐘知天下

- **Area globes.** The four world areas have a globe each, from the
  organisation's pictures on the old site. Two of the four came as a banner
  with large text; the globe is cut out of it as a circle
  (`scripts/make-area-globes.mjs`). The globe stands at the head of each area
  group. Two tints exist while the choice is open: the original green, and
  one with the land in the hue of `--table`. `?globes=teal` shows the second
  one (temporary switch, `src/lib/area-globes.ts`).
- **Years.** The years are a third level under the submenu item
  十分鐘知天下. They use the row of years of 大事紀 and 保守觀點. Each year
  is a page, so the active year is the current page.
- **Light strip.** The index and the year pages show the 保守價值 submenu. A
  single day keeps the breadcrumb.
- **Index.** The description above the years and the old banner picture are
  removed. The head band carries the page's sentence in short and the number
  of days. Under the row of years: the newest day (two items of each area,
  the marked ones first, with a link to the whole day), then the dates of the
  year by month. On a wide window a month is one line with one column per day
  of the month.

## Note, 2026-12-24 (thirty-first): 保守價值 and 保守觀點 are two pages

The 保守價值 section has four pages, and each tab's label is its page's
title:

| Tab | Path | Holds |
|---|---|---|
| 保守價值 | `conservative-values/` | The table with the six points, the text about the values, and a closing row of links to the other three pages |
| 保守觀點 | `conservative-values/opinions/` | The list of opinion pieces |
| 左右大測驗 | `conservative-values/left-or-right/` | unchanged |
| 十分鐘知天下 | `conservative-values/daily-news/` | unchanged |

- **保守觀點** has the page pattern of 大事紀: a head band with the title and
  the count, a row of years inside the page, one section per year. An item
  goes to the group of its year. The first item with no date, and all items
  after it, go to one last group (更早). A group shows 12 items; one control
  opens the rest of the group.
- **保守價值** closes with the row of links in all three locales. The row
  shows what the home page's 本會工作 shows for the same pages.
- The home page's 保守觀點 links and the trail of an article page lead to the
  new page. The old site's `Conserve*` addresses still lead to
  `conservative-values/`.
- The row of years and its script are one component (`YearRow.astro`).

## Note, 2026-12-24 (thirtieth): the table's shadow is as clear as a seat's

The table's shadow is one flat ellipse, like a seat's: the table's bottom
ellipse moved by `HOME_LIGHT`, in `--table-edge` at .24, with a blur of
1.75 (a seat: 1.5). The light is lower than in the twenty-ninth note:
`dx: 0.9`, `dy: 0.6`, so the table's shadow is 12.6 to the right and 8.4
lower, and a seat's shadow 10.8 and 7.2. The roster table's shadow and the
number badges keep the same direction. The wide soft
shadow and the close shadow at the wall are removed. The shadow shows as a
narrow crescent at the table's lower right; it stays inside the ring and
does not reach a seat.

## Note, 2026-12-24 (twenty-ninth): one light for the table picture

`HOME_LIGHT` in `src/lib/round-table.ts` is the picture's one light:
`dx: 0.5`, `dy: 0.45` (a point `h` above the floor has its shadow `h × dx`
to the right and `h × dy` lower), and `soft: 0.5` (blur for each unit of
height). The light stands high at the upper left.

| Part | Before | Now |
|---|---|---|
| Table's floor shadow | centred, 14 units lower, blur 9 | 7 to the right and 6.3 lower (the wall is 14 high), blur 7, same size as the table's bottom |
| Close shadow at the wall | centred, 6 lower, blur 4 | a third of the fall, blur 3.2 |
| Seat shadow | a thin ellipse straight under the seat, `--table`, no blur | the ball's outline on the floor: 12 × 8.4 (the ring's ratio), 6 to the right and 5.4 lower, `--table-edge`, blur 1.5 |
| Number badge | shadow straight down | to the right and down |
| Roster table | shadow straight down, 18 px | 9 px to the right and 14 px down, lighter |
| Table top | lighter towards the front | lighter towards the front left |

The highlight of each seat (upper left) and the wall (dark at its right
end) already agreed with this light and are not changed. The ring keeps
equal space behind and in front of the table's bottom.

## Note, 2026-12-24 (twenty-eighth): one rule for shadows

A shadow means "this is above other content". Nothing else has one. The
rule and its table are in the [design guide](guide.md), section 5;
`tests/shadows.test.ts` holds the allowed list.

What changed:

| Group | Before | Now |
|---|---|---|
| Header | soft shadow and a light inner line | the 1 px lower line only. The header scrolls away with the page (`position: relative`). |
| Photographs and thumbnails (8 rules) | print shadow | a 1 px line inside the picture, `--photo-edge` |
| Publication covers | shadow, and a lift on hover | the 1 px line; on hover the line takes the accent colour |
| Cards (`.event-guests`, `.cta-link`, `.about-facts`) | card shadow | sheet colour and a 1 px line; outer sizes are the same |
| Buttons (`.button`, the primary hero button) | gradient and shadow | flat `--table`; hover is `--table-edge` and the underline |
| Footer | a line and an upward shadow | the line |
| Phone menu, year panels | own values | `--shadow-float` |
| 大事紀 row of years | none | a short fade under it while stuck (`--float-edge`), set by `data-stuck` |

The tokens `--shadow-print` and `--shadow-card` are removed.
`--shadow-float`, `--float-edge` and `--photo-edge` are set once and follow
the scheme through `--shade-rgb`. The ground of the row of years is now a
`border-image` paint, and its hairline is its `::after`.

## Note, 2026-12-24 (twenty-seventh): shadows belong to the table picture

The rule "no shadow" is for elements of the interface: bullets, marks in
menus and lists, column heads, the logo plate. Inside the table picture
the shadows are part of the drawing and stay: the floor shadow under the
table, the shadow under each seat, the shadow of the number badges
(`.ht-num`), the soft shadow under the roster's table. None of them was
changed by the twenty-first note. The rule is in the
[design guide](guide.md), section 5.

## Note, 2026-12-24 (twenty-sixth): column heads of 國際夥伴交流; one line in the row of years

- **國際夥伴交流.** Each column head is a seat and its own line. The line
  starts under the seat's centre, so the two touch. It ends where the space
  between two columns starts (`--ally-gap`: 40 px, 56 px from 1080 px), so
  it does not reach the next column's seat. Stacked on a phone, each line
  runs to the column's end. This replaces the gap after the seat of the
  twenty-first note. No other place has a seat at the head of a line in a
  row of columns.
- **大事紀, the row of years.** The row has one line: a hairline in the
  divider colour (`--rule`) as its lower edge, drawn inside the row. The
  active year is the heavier weight and a 2 px segment in `--accent` that
  lies on the hairline, as wide as the year's text. There is no underline
  under the text and no teal border. The row is 44 px high at rest and
  stuck. This replaces the mark of the twenty-third note.

## Note, 2026-12-24 (twenty-fifth): two sets of tones for the seat

Each scheme sets the seat's three tones twice: `--sv-pewter-0/1/2` for
light grounds and `--sv-pewter-dark-0/1/2` for dark grounds. The dark
containers (`.home-guests`, `.site-footer`, `.band-head`) put the second
set in place of the first, so a seat inside them is right with no class of
its own. The drawing is the same: base, hard-edged shade, small highlight.

Contrast of the seat's base tone against its ground:

| Scheme | Light ground: before | now (`--paper` / `--linen`) | Dark ground: before | now (`--table` / `--table-2`) |
|---|---|---|---|---|
| `teal` (pewter) | 2.0 / 1.8 | 3.4 / 3.1 (`#6f8789`) | 2.2 / 2.0 | 4.0 / 3.6 (`#dfe6e6`) |
| `warm` (brass) | 2.2 / 1.9 | 3.5 / 3.2 (`#9a7a34`) | 2.1 / 1.9 | 3.8 / 3.4 (`#e9dcb4`, pale brass) |
| `classic` (ink) | 7.1 / 6.4 | not changed (`#4a515c`) | 1.6 / 1.8 | 4.6 / 4.0 (`#f3f1eb`, paper white) |

The pewter and brass seats were under 3:1 on both kinds of ground, so the
light-ground set is a step darker and the dark-ground set is pale. The
only seats on a dark ground today are those of 座上賓 on the home page.
Their thin light rim is removed. `tests/palette.test.ts` holds the 3:1
limit for both sets in every scheme.

## Note, 2026-12-24 (twenty-fourth): the main menu marks its current item with a bar

The current item of the main menu has a bar, not a seat: 3 px high, in the
scheme's accent colour (`--accent`, at least 3:1 on `--sheet`), on the
header's bottom edge, as wide as the item's text. It is drawn outside the
flow, so no item moves. The item keeps `aria-current="page"`, the accent
colour and weight 500. Hover is the accent colour only; focus is the focus
ring. In the phone menu the current row has the same bar at its left side;
every row has the same left space, so the rows do not move.

This replaces the main menu line of the twenty-first note. The three levels
of navigation have three marks:

| Level | Where | Active mark |
|---|---|---|
| 1 | Main menu | bar in the accent colour on the header's edge |
| 2 | Submenu in the light strip, tab strips, year rows of the lists | seat before the text |
| 3 | Row of years inside 大事紀 | heavier weight and a thin underline |

## Note, 2026-12-24 (twenty-third): 大事紀, the row of years

- The row of years stands directly under the head band, with no space
  between them. The line about TW Mandarin wording (ja, en) stands under
  the row. The row has the same height at rest and stuck to the window's
  top (44 px and its 2 px lower edge).
- The link back to the top of the page is removed.
- **The active year.** The row had no active state before: its items were
  plain links into the page. Now the year whose entries are under the row
  is marked while the page scrolls, and a clicked year at once
  (`aria-current="location"`). At the top of the page the newest year is
  active; at the end the oldest one, even if its section is short. Folded
  years count like open ones. The rule is `activeIndex()` in
  `src/lib/year-row.ts`; the script is in `AboutTimeline.astro`. With no
  script the row works as plain links and no year is marked.
- **The mark.** This row is the third level of navigation (the main menu,
  the submenu, then the years inside one page), so its mark is quieter:
  the ink colour, weight 600 and a thin underline in the accent colour.
  No seat. Each link keeps the width of its heavy form, so the row does
  not move when the mark moves.
- `npm run test:phone` checks after each jump that one year is marked, and
  that it is the right one.

## Note, 2026-12-24 (twenty-second): the home hero's two buttons

The two buttons of the home hero are 保守價值 (the primary, dark one) and
關於本會 (the secondary one), with the main menu's labels in each locale.
They link to the first page of each section. Before, they were 關於本會
and 福和會成員. On the ja page the buttons have 18 px side padding, so the
two labels stand in one row in the 268 px column.

## Note, 2026-12-24 (twenty-first): seats without outline and shadow; a flat logo plate

One rule for a seat (the small globe) that sits on a line: a gap separates
it from the line, and the ground shows in the gap. No seat has a light
outline. No seat has a shadow. The seat keeps its flat shading.

| Seat | Before | Now |
|---|---|---|
| Heads of the three columns of 國際夥伴交流 | ring in `--paper`, shadow | no ring, no shadow; the column's top edge starts 5 px after the seat (`border-image`) |
| Timeline marks | ring in `--paper` | no ring; the line stops 4 px before the seat and starts again 4 px after it |
| Roster cards | small shadow | no shadow |
| Current item of the main menu | ring in `--sheet` all round | ring in `--sheet` only on the header's rule and above it (`clip-path`) |
| Submenu, tab strip, year row, lists | no ring, no shadow | the same |

The page's ground is `--paper` with the grain over it, so a ring in plain
`--paper` was lighter than the ground and read as an outline. A line that
stops before the seat needs no colour, so it is right in every scheme.

The seat of the main menu is across two grounds: the header above the rule,
and the light strip or the hero under it. The ring has the header's colour
and exists only on the rule and above it. Under the rule the seat stands on
the lower ground with no ring.

The seat's main tone against the page (`--sv-pewter-1` on `--paper`) is
2.0:1 in `teal`, 2.2:1 in `warm` and 7.1:1 in `classic`; its dark edge
(`--sv-pewter-2`) is 4.3:1, 4.3:1 and 16:1. These numbers are the same as
before: the ring and the shadow did not add contrast. The current item is
also marked by its colour and weight.

The plate around the logo (`.logo-plate`, footer and roster) has no drop
shadow and no rim line. The plate's colour alone is 3:1 on the band. The
logo is not changed.

## Note, 2026-12-24 (twentieth): the lead event of 最新活動 reads like the rows

- The words beside the large photograph start at the photograph's top.
- The lead event has the same parts as a listing row, in the same order:
  the large date (`05.02` and the year), the title, the photo count, the
  notice for a text that is not translated, the summary, the guests line and
  the coverage link with its count. `EventDate.astro`, `EventMeta.astro` and
  `EventNotes.astro` are used by both `Hero.astro` and `EventCard.astro`;
  the photo count comes from `photosLabel()` in `src/lib/events.ts`.
- From 900 px the column is as high as the photograph. The guests line, the
  coverage link and 「閱讀全文」 stand on its bottom edge, over a thin rule,
  so the space under the summary lies inside the column, not at its end.
  The title is a little larger (up to 44 px).

## Note, 2026-12-24 (nineteenth): the banner's stripes have the cloth's proportions

Measured on the cloth banner in the photograph of 2026-05-02, as shares of
the banner's height (estimates from a photograph):

| | Cloth | Home hero (88 px high) |
|---|---|---|
| Stripe width | about 9 % | 8 px (9 %) |
| Gap between stripes | about 5 to 6 % | 5 px (6 %) |
| Stripes in a corner | 5, the last one cut by the corner | 4, and a small teal tip in the corner |
| Reach along the edge | about 0.8 to 0.9 of the height | 74 px (0.84) |
| Where | bottom left and top right | bottom left and top right |

The stripes were 6 px with 7 px gaps before. On the en page each corner has
two stripes of the same width, because the English name is long.

## Note, 2026-12-24 (eighteenth): the banner's stripes are cut out

The 45 degree stripes of the name row are no longer white. They are cut out
of the teal block with a mask (two `linear-gradient` layers, one for each
corner, `mask-composite: intersect`). The hero's own ground shows through
them, with its light and its grain, so they match it in all three schemes.
The name is the only white in the banner.

Each corner starts with a small teal tip before the first stripe, so the
block keeps its four corners. The count (four in each corner) and the widths
(6 px and 7 px; en 3 px and 4 px) are as before.

## Note, 2026-12-24 (seventeenth): the table on the first tab of 保守價值

The first tab of 保守價值 (`conservative-values/`) shows the table of the
home hero with the six value points at it. The page is where the six points
come from, so the table is its subject.

- **One component.** `ValueTable.astro` holds the picture (`HomeTable.astro`)
  and the list of the points. The home hero and this page both use it, so
  the geometry, the seats and the list are written once. The home hero looks
  as before.
- **Layout.** The head band is the same as on the other two tabs: the title
  only, the same height. The table stands under it, centred, on the page's
  light ground, so the teal table is not on the teal band. The picture is up
  to 660 px wide here (600 px in the home hero). No slogan column and no
  banner stand beside it. At 1440 × 900 the title and the whole table are on
  the first screen. The prose (and on the en page the quotation) follows.
- **The plain list is gone.** The six points stood as a plain list under the
  title on this tab. The table takes its place. The other two tabs never had
  the list, so they are unchanged.
- **Under 1000 px** the points are a numbered list under the picture and the
  seats carry the same numbers, as in the home hero. On a phone the picture
  runs to the screen's edges.
- **The cards are not links.** The page's text is one part (全球保守政黨與
  組織) and then the list of 保守觀點. It has no part for each of the six
  points, so a card has nothing of its own to lead to.
- **en.** The organisation wrote no English list. The table shows the draft
  translation that the home page uses (`VALUE_POINTS_EN_DRAFT`, Q7 in
  `docs/open-questions.md`). The Barry Goldwater quotation stays, under the
  table.

## Note, 2026-12-24 (sixteenth): the submenu in the light strip; 關於本會 in four pages

### The light strip under the header

The strip under the header holds one thing: the section's submenu or the
breadcrumb. **The rule:** a page that is an item of its section's submenu
shows that submenu. Every other page below the home page shows the
breadcrumb. No page shows both.

| The strip shows | Pages |
|---|---|
| The submenu (tabs) | 關於本會, 大事紀, 福和會成員, 出版品; 保守觀點, 左右大測驗, 十分鐘知天下 |
| The submenu (years) | 國內活動 and 國際交流: the section's first page and each year page |
| The breadcrumb | one event; one article; one year and one day of 十分鐘知天下 |
| Nothing | the home page |

- The years of 十分鐘知天下 are a list inside one sub-page. They are not the
  section's submenu, so they stay in the page, and a year page keeps the
  breadcrumb as the way back. Its title now stands in a head band, as on a
  year of 國內活動.
- The submenu is out of the teal band. The band holds the page title and one
  line of content. On the four 關於本會 pages the band has one height from
  900 px (132 px and the inlay line). On a phone the band is as high as its
  own lines.
- The submenu is a `nav` with the section's name as its label; the current
  item has `aria-current="page"` and the seat before it. Links are 44 px
  high. The strip has the page's ground, so the focus ring is the page's own
  (`--accent`).
- A long submenu wraps to a second line (en, 390 px: three items and one).
  No item is hidden. `npm run test:phone` checks that every submenu link is
  whole on the screen. The years of an events section are one closed list on
  a phone, as before.
- The layout takes the submenu in the slot `subnav` (`BaseLayout.astro`). A
  page that fills the slot gets no breadcrumb.

### 關於本會 is four pages

| Page | Path | Content |
|---|---|---|
| 關於本會 | `about/` | the introduction: who, why, when, how, what; the founding photograph; the facts and the contact details |
| 大事紀 | `about/timeline/` | the timeline: the row of years, lead entries, folded years |
| 福和會成員 | `about/roster/` | as before |
| 出版品 | `about/publications/` | as before |

- `about/` stays the section's first page, so links to it still work. A link
  to a year on the old page (`about/#y2024`) opens the first page; the years
  are at `about/timeline/#y2024`.
- **The introduction** is five short parts. Each has a heading in the display
  face at the left and two sentences, so the page is not one block of text.
  The five parts are one list beside the founding photograph and the facts
  sheet: the same label column, the same text edge and the same hair line
  between them. What is the fifth part: the slogan as its opening line, then
  the six points in one column.
- The parts link to where the site shows the matter: 福和會成員; 大事紀;
  國內活動, 國際交流, 保守觀點, 出版品, 十分鐘知天下; 保守價值.
- The sentences are in `src/lib/about-intro.ts`. They are made from the
  organisation's published texts: the 福和會章程, the page of the founding
  press conference, the timeline, the 十分鐘知天下 page and the slogan.
- **大事紀.** The founding year now shows its photograph in the list, because
  the introduction is on another page. The band's line gives the years and
  the number of entries.

## Note, 2026-12-23 (fifteenth): the name row is the banner; flat seats; a lighter shadow

### The name row of the home hero

The name row is the organisation's printed banner in digital form, in all
locales and schemes. The trial switch (`?hero=`) and its two other forms
are removed.

- **Block.** As wide as the text column, at least 88 px high, the name in
  white 魏碑體 (blackletter on the en page), centred in the whole block.
- **Stripes.** White, at 45 degrees, running down to the right, in two
  corners: the bottom left and the top right, as on the cloth. Four stripes
  in each corner, 6 px wide with 7 px between them (en: 3 px and 4 px,
  because the English name is long). They are two `linear-gradient` layers
  with hard stops; there is no picture.
- **No logo** stands in the block. The registered logo stays in the header.
- **Colour.** The printed banner is `#00a89c`. White on it is 2.97:1. The
  block uses `#00a397` (`--banner`, the same hue, the same in all three
  schemes): 3.1:1, enough for the large name.
- **Flat cloth.** Square corners, no shadow, no gradient that would make it
  look raised.
- **The mission line** stays under the banner. No small text stands on the
  banner teal.
- **The primary button** is dark (`--ink`), so the banner is the only teal
  block in the column.
- The row is still the page's `h1`, with the same name as its text.

### The seat is flat shaded

The small globe (the seat) is drawn the same way everywhere: bullets,
current-item marks in the menu and the tabs, timeline marks, roster seats,
guests, and the six seats of the hero table.

| Part | How |
|---|---|
| Base | one flat colour |
| Shade | one darker crescent at the lower right, with a hard edge |
| Highlight | one small light disc at the upper left, with a hard edge |
| Ground shadow | hero table only: one flat ellipse, no blur |

The light comes from the upper left, as on the table. In CSS it is the
token `--seat` (two `radial-gradient` layers with hard stops). In the two
SVG pictures it is one `radialGradient` with a focal point and paired
stops. The three colours are `--sv-pewter-0/1/2` (and `--sv-sphere-0/1/2`
in the hero): pewter in `teal`, brass in `warm`, ink in `classic`. At 5 px
the highlight is less than one pixel, so the seat reads as two tones.

### The table's shadow

| Shadow | Before | Now |
|---|---|---|
| Soft floor shadow (`.ht-floor`) | opacity .42, blur 6 | opacity .2, blur 9 |
| Shadow at the foot (`.ht-foot-shadow`) | opacity .4, blur 3 | opacity .26, blur 4 |

Both still lie on the floor ellipse under the table, so the ring looks
even around it.

## Note, 2026-12-23 (fourteenth): 出版品 covers and the 會刊 row; folded years

- **會刊 row, 1000 px and wider.** The four issues share one grid:
  `340px repeat(3, minmax(0, 1fr))`. The large cover stands at the left. Its
  title, details and link stand at the top right, and the three other issues
  stand under them, spread over the three columns. No part of the row is empty.
- **Text covers.** The first page of three papers (`20190317.pdf`,
  `20201003F.pdf`, `20210425.pdf`) is a title page on white paper. At the size
  of a cover it looked like a missing picture. `npm run publications:covers`
  now measures each cover (mean grey, 0 to 255) and writes `plain: true` into
  `src/lib/publication-meta.json` from 244 up. For these the page shows a text
  cover: a line in the table colour, the kind, the title and the year, all from
  the item's own data. It is hidden from screen readers, because the title
  follows as the link's text.
- **A cover in landscape format** keeps its own shape and has no white band.
- **Folded years in the timeline.** The lead photograph is 216 px wide while
  the year is folded (320 px when open), so less is empty under the lead title.
- **企業精神治國** prints no year, so the page shows none. Q8 in
  `docs/open-questions.md` asks for it.

## Note, 2026-12-23 (thirteenth): the band on a phone, lead pictures, 出版品 by year

### No page is wider than the screen

- The head band of the inner pages paints its ground to the full width of
  the window with a border image and an outset. That is paint only. Before,
  it used a box 100vmax wider than the page on each side. A phone browser
  sized its layout window to that box (1218 px on a 390 px screen), even
  though the box was clipped, and sticky rows and links to a place on the
  page missed their target. This held for every page with the band.
- `npm run test:phone` (`scripts/check-phone-width.mjs`, also run by
  `npm test`) opens 36 pages of all kinds and locales in Chrome's phone mode
  at 390 px. Each must be 390 px wide, and every year link of the timeline
  must land on its year, folded and unfolded.
- Narrow: the row of years shows all nine years, each with the same share
  of the width. The link to the top is its arrow.

### The picture of a timeline entry (`pickPicture`, `yearParts`)

- An entry shows the first *photograph* among its event's cover and
  gallery. A photograph is in landscape format (1.2 to 1 or wider) and is
  not a file named as a poster or a logo, nor one of the listed stills
  (`NOT_PHOTOGRAPHS`).
- No picture stands twice on the page. The founding photograph stands in
  the introduction, so the year 2018 has a text-only entry.
- An event with no photograph shows its cover whole, small, never cut.
- The lead entry of a year is the newest entry whose event cover is a
  photograph. A year may have no lead picture.

### 出版品

- **The magazine first.** Its newest issue is large, with its year, page
  count and size beside it and a link to its event page; the other three
  issues stand beside it.
- **The forum papers by year**, newest first. The year is set as the years
  of the timeline are (same numeral, same rule), so the two tabs read the
  same way. Each paper is a row: cover at the left, title and details.
- Then the charter and the position paper.
- Covers are made at 960 px, so the large cover is sharp on a screen of
  twice the density.

### Focus ring

- Under the band, links have the page's own focus ring (`--accent`, 4.5:1
  on the page in all three schemes). A rule gave the band's light ring to
  the whole page under the tab strip; it is removed.

## Note, 2026-12-23 (twelfth): 關於本會, second pass

This note changes parts of the ninth note. Where the two differ, this one holds.

### The head band

- The band of all three tabs is lower, and each carries its title and one
  line of content (`.band-head`, `.band-line`).

| Tab | Title in the band | Line in the band |
|---|---|---|
| 關於本會 | the name, drawn in 魏碑體 (en: blackletter), white | the mission line |
| 福和會成員 | 福和會成員 | the six role groups with their counts, each a link to its group |
| 出版品 | 出版品 | the count of documents, the format and the language, said once |

- The first tab has one title: the name. Its `h1` reads "關於本會 — 福和會"
  (the first part for a screen reader only). The label 關於本會 is on the
  page in the breadcrumb and the tab. The name is not drawn a second time.
- From 900 px the title and the line of the other two tabs share one row.

### 關於本會

- The six points have a seat as their bullet, not numbers: nothing on the
  page refers to a number.
- The founding photograph is shown at 480 px at most (the file is 960 px
  wide), with a source for screens of twice the density.
- **The row of years stays at the top of the window** while the timeline
  scrolls. At its right end is a link back to the top of the page.
- **One lead entry in each year**: the newest entry with a photograph. It
  has a 320 px photograph and its text in the serif. The other rows are
  compact: date and section at the left, text, a small photograph at the
  right (no photograph on a narrow screen).
- **The two newest years are shown whole.** An older year shows its lead
  entry and the entries about the organisation itself; the rest is in a
  `<details>` ("其餘 5 則"). The entries are in the HTML, so a search of the
  page finds them and no script is needed (`yearParts` in
  `src/lib/about-timeline.ts`).
- en and ja: one line under the heading explains the small mark ("TW" /
  「華語」) on an entry shown in TW Mandarin.
- en, narrow: in the sheet of facts a value stands under its label, and
  the e-mail address and the telephone number do not break.

### 福和會成員

- The role links in the band name the arcs of the table. While a role
  link or a name on the table has the pointer or the focus, that group's
  arc lights and the centre of the table shows the group's name (CSS
  `:has()`, written into the page for the six groups).
- Narrow: the table is a small mark (228 px) with no names. The role links
  in the band and the cards carry the people.

### 出版品

- The two basic documents are wide rows (cover at the left). The cards do
  not repeat the language. Covers have a source for screens of twice the
  density.

## Note, 2026-12-23 (tenth): the seat is a bullet, not a heading ornament

The small globe (the seat) no longer stands before a section heading.

| Where the seat was removed | Pages |
|---|---|
| Section headings (`.block-title`) | home: 本會工作, 最新活動, 國際夥伴交流, 座上賓, 支持福和會, 十分鐘知天下, 保守觀點; 關於本會: 大事紀; 出版品: the three group headings; event pages: 活動照片 |
| The 在座 label on an agenda row (`.card-guests-label`) | home, 國內活動, 國際交流 and their year pages |

A section heading now opens with a short rule (44 x 2 px, the table's
colour; the light rim colour on the 座上賓 band), 18 px above the text. The
size, the weight and the space under the heading are as before.

Where the seat stays, and why:

| Place | Why |
|---|---|
| The current item of the main menu, the tab strip and the year row | it marks where the reader is |
| The six value points (numbered seats), the points on the 保守價值 page | list items |
| Guests in 座上賓, people on the roster | one seat for one person |
| The round tables (home, roster) | they are seats |
| Entries of the timeline; the three columns of 國際夥伴交流 | points on a line |

Two places were not clear. The 在座 label is a label, not a list item, so
its seat is removed. The seat on each column of 國際夥伴交流 sits on the
shared line (the table's edge) and marks a place at the table, so it stays.

## Note, 2026-12-23 (ninth): the 關於本會 section

The three pages of 關於本會 are built again. Every word and number on them
is content the site already had.

### One head for the three tabs

- All three tabs carry the breadcrumb, the tab strip and the page title in
  one head band, at the same height. The first tab has the short trail
  首頁 › 關於本會 (other top-level pages have no trail).
- The first tab is named after the section: 關於本會 / 本会について / About.
  Tab label, `h1` and `<title>` are the same words. The list of dates is a
  part of that page, under its own heading (大事紀 / 主要なイベント / Timeline).
- A tab link is 44 px tall.

### 關於本會: the introduction, then the timeline

| Part | What it shows | Where it comes from |
|---|---|---|
| Name | the 魏碑體 drawing (en: the blackletter drawing) | `NameMark.astro` |
| Mission line | serif, 22 to 28 px | `src/lib/slogan.ts` |
| Six value points | numbered, two columns, with a link to 保守價值 | `src/lib/value-points.ts` |
| Photograph | the founding event, with the timeline's own line for it | the event's cover picture |
| Sheet of facts | the founding date and entry; the chairman; counts of seats, events and publications, each a link; telephone, e-mail, address | timeline, roster, event and publication data; `src/lib/contact.ts` |

The timeline (`src/lib/about-timeline.ts`, `AboutOverview.astro`):

- **By year, newest first.** A visitor first wants to know what the
  organisation does now, and the introduction above the list already gives
  the founding date. A row of year links jumps to any year. From 900 px the
  large year numeral stays in view while its entries scroll.
- **Each entry is tied to its event page**, where one exists: 42 of the 45
  entries. The entry's text is the link, and the event's cover photograph
  stands beside it. A table names the event where the date alone does not
  settle it (two entries on one day; two entries whose dates the list and
  the event pages give the other way round).
- **Three entries are about the organisation itself**: the founding and
  the two new chairmen. They are set larger, in the serif, with a table-coloured
  mark. The two about a chairman link to the roster.
- **One list in three languages.** The TW Mandarin list has 45 entries, en
  37 and ja 31. An en or ja page shows all 45: its own wording where it
  has one, the TW Mandarin wording with `lang="zh-Hant"` and a small mark
  where not. en also has one entry of its own.
- The marks on the line are the site's seats. Wide: date, photograph, text.
  Narrow: date and text, the photograph at the right.

### 福和會成員

- The round table stays. It now fits the first screen under the head band
  (its size follows the window's height; least 430 px, en 510 px).
- **Groups by role**, read from each person's role in the TW Mandarin file
  (`src/lib/roster-groups.ts`): 理事長 (2), 副理事長 (2), 常務理事 (3), 理事 (10),
  監事 (3), 追思 (2). On the table each group has an arc between the table
  and its seats. Under the table each group has a heading (`h2`); a
  person's name is an `h3`.
- **A click on a seat** opens that person's card. The card gets a frame in
  the table's colour, and the seat and the name on the table are marked
  (CSS `:has()` and `:target`; no script).
- Cards: every card has a seat mark (hollow for a member who died), text at
  15 px in the ink colour. A card shown in TW Mandarin on a ja page has a
  small mark, not a notice box.
- Narrow: the list of names under the table is not shown, because the
  cards below hold the same names.
- en: "Dr." and "Prof." stand before the name (`prefix` in the person file).

### 出版品

- Three groups, from each document's own first page: 章程與觀點 (2),
  會刊 (4), 論壇文集與手冊 (10). Newest year first inside a group.
- Each item is a cover card: the first page of the PDF, the title, the
  year, the page count, the file size, the language. A forum paper links to
  its event page.
- The cover pictures and the page counts are made by
  `npm run publications:covers` (poppler) and are in the repo, so the build
  needs no PDF tool. A test fails when a PDF and its recorded size differ.
- Titles are TW Mandarin on all three locales (with `lang` on en and ja);
  group names, year, pages, size and language are in the page's language.

### Open points for the organisation

`docs/open-questions.md`, Q8: two dates that the list and the event pages
give differently, spellings in the English texts, and the entries that en
and ja do not have.

## Note, 2026-12-23 (eighth): no slogan block on the 關於本會 pages

The three 關於本會 pages (大事紀, 福和會成員, 出版品) no longer open with the
slogan block, in all three locales. The home hero now carries the slogan,
the four values, the name and the mission line, so these pages do not
repeat them.

- Page order: header → breadcrumb → tab strip → the page's `h1` → content.
- The tab strip and the `h1` form one head band, the same as on the
  十分鐘知天下 day pages (18 px above the strip, 22 px between strip and title).
- `Slogan.astro` and its styles are removed. The words stay in
  `src/lib/slogan.ts`, which the home hero reads.

## Note, 2026-12-23 (seventh): serif display type, with small font files

The site's display text is a serif. Reading text and controls stay sans.
There is no type switch: an earlier trial had one (`data-type`, `FRA_TYPE`,
`?type=`), and it is removed.

### The rule: serif for display text, sans for reading text

| Web serif (`--display`) | Sans (`--sans`), fonts of the device |
|---|---|
| Slogan, mission line | Body paragraphs |
| Page titles, block titles, headings in a body | Menus, buttons, breadcrumb |
| Event titles (cards, lists, event pages) | Dates, counts, meta |
| The six value points, quotations | Lists such as 十分鐘知天下, tables |
| Large numerals (card dates, day pages) | Footer contact lines |

- Long reading text (an event's body, a day of 十分鐘知天下, a card's
  summary) uses `--serif`: a serif of the reader's device. It downloads no
  font. This keeps the font files small.
- The 魏碑體 name and the blackletter English name are drawings. They are
  not set in a font.

### Fonts and licences

| Text | Font | Styles | CSS name | Build-time package |
|---|---|---|---|---|
| TW Mandarin | Noto Serif TC | 400, 700 | `FRA Display TC` | `@expo-google-fonts/noto-serif-tc` |
| Japanese | Noto Serif JP | 400, 700 | `FRA Display JP` | `@expo-google-fonts/noto-serif-jp` |
| Latin | Spectral | 400, 400 italic, 700 | `FRA Display Latin` | `@expo-google-fonts/spectral` |

- **Licence.** All three fonts are under the SIL Open Font License 1.1. It
  allows use, subsetting and self-hosting. A test reads the licence field of
  the three packages.
- **Self-hosted.** The files are under `/fonts/` of the site. No page asks
  another host for a font.
- **CSS names.** The families have their own CSS names, not the fonts' names.
  So a font named Noto Serif TC on a reader's device is never mixed with a
  subset file.
- **Each language has a stack.** zh: TC, then JP. ja: JP, then TC. en:
  Latin, then TC, then JP. A character goes to the first family that holds
  it. Behind them stand serif faces of the device, for the time before a
  file arrives (`font-display: swap`).

### How the font files are made

`integrations/display-fonts.mjs` is an Astro integration. It runs at the
end of `npm run build`, with no other step:

1. It reads every built page and collects the characters of its display
   text, for each family and weight (`integrations/display-text.mjs`, which
   repeats the display rules of `base.css`; a test compares the two lists).
2. It cuts each full font down to those characters (`subset-font`), as woff2.
3. Each family and weight gets two files:
   - **core**: the characters of the three home pages, and those that 20
     pages or more use;
   - **rest**: all other characters. A page with no such character never
     loads it. The two files share no character.
4. It writes `dist/fonts/`: the font files and one stylesheet, each with a
   content hash in its name, and `manifest.json`.
5. It puts into each page the link to the stylesheet and a preload link for
   each font file the page uses.

When the content changes, the next build makes new files. `astro dev` does
not run this step, so the dev server shows the device's serif.

| Face | Characters on the whole site | core | rest |
|---|---|---|---|
| TC 400 | 455 | 135, 32 kB | 320, 66 kB |
| TC 700 | 482 | 158, 37 kB | 324, 69 kB |
| JP 400 | 351 | 148, 38 kB | 203, 53 kB |
| JP 700 | 282 | 148, 42 kB | 134, 34 kB |
| Latin 400 | 70 | 56, 20 kB | 14, 5 kB |
| Latin 400 italic | 30 | none | 30, 16 kB |
| Latin 700 | 71 | 65, 22 kB | 6, 4 kB |

All font files of the site: 13 files, 0.45 MB (the unsplit trial had 480
files, 15 MB). The step takes about 7 seconds of a build of about 20 seconds.

### Download on a first visit

Measured in Chrome at 1440 px (`node docs/design/type/measure.mjs`):

| Page | Font files | Font bytes |
|---|---|---|
| Home, zh-tw | 2 | 72 kB |
| Home, ja | 4 | 154 kB |
| Home, en | 4 | 116 kB |
| An event, zh-tw / ja / en | 2 / 2 / 1 | 101 / 94 / 21 kB |
| A day of 十分鐘知天下, zh-tw / ja | 1 / 1 | 33 / 39 kB |
| 國內活動 list | 4 | 211 kB |
| 福和會成員, ja (the largest page) | 6 | 282 kB |

In the trial the home pages downloaded 1.2 to 2.1 MB of fonts. The English
home page needed 1.2 MB because it shows TW Mandarin titles, and each of
their characters pulled in a whole slice of the unsplit font.

### Weights and spacing

| Item | Setting |
|---|---|
| Large titles, block titles | weight 400, spacing .02em (en: 0) |
| Slogan | 700 and 400, spacing .02em |
| Titles of cards, people, small headings | weight 700 |
| Numerals | lining and tabular |
| en slogan | up to 37 px, to keep two lines in the 268 px column |
| The six value points | one weight (400) |
| Dates beside a person's name | sans |

The home hero fits the first screen. Lower edge of the buttons: zh-tw 478 /
504 / 527 px, ja 544 / 550 / 558 px, en 540 / 551 / 556 px at 1100 × 800 /
1280 × 720 / 1440 × 900. The slogan has two lines in zh-tw and en, three in ja.

### Checks

- `tests/display-fonts.test.ts`: every display character on every built
  page is in a declared font file of its language and weight, and the page
  preloads exactly the files it uses (this fails when content adds a
  character that no font holds); a home page loads at most 300 kB of fonts
  and only core files; no page loads more than 400 kB; no font request
  leaves the site; the display list of `base.css` and of the build agree.
- `docs/design/type/measure.mjs`, in Chrome: the downloads above; no request
  to another host; no display text drawn with a font of the device.

Record of the trial: `docs/design/type/` (three comparison sheets).

## Note, 2026-12-23 (sixth): the organisation's teal is the primary colour

### The fact

福和會 has a standard teal. Two values of it are on record:

| Where | Value | Hue | White text on it |
|---|---|---|---|
| Header of the earlier website (`darkcyan`, `legacy/fra.css`) | `#008b8b` | 180° | 4.1:1 |
| Slogan banner (`FRAslogan.svg`) | `#00a89c`, with `#129f94` | 176° | 3.0:1 |

The site's primary colour is now this teal. The schemes `green`, `blue` and
`warm-green` are removed. Three schemes stay, and all three have the teal as
the primary colour: `teal` (the default), `warm` and `classic`.

### How the teal is used

- **Where no small text depends on it, the brand values are used as they
  are.** The table top is a gradient from `#008b8b` (back) to `#00a89c`
  (front) in all three schemes. The lit centre of the roster table uses the
  same two values.
- **Where text sits on it, the teal is a little deeper.** White text on the
  brand values is under AA, so the bands, the footer and the primary button
  use `--table` and `--table-2`: the same hue, made deeper until white text
  is AA. `--table-2` is at the limit (4.5:1), so the band is as near the
  brand teal as AA allows.
- **Secondary text on the bands is nearly white.** On a mid-tone band a grey
  would be under AA. `--rim-2` is a very pale tint (4.5:1 or better).
- **Links on paper** (`teal`, `warm`) are a deeper teal, 6:1 on paper.

### The three schemes

| | `teal` (default) | `warm` | `classic` |
|---|---|---|---|
| Idea | Cool and plain: the teal leads | 橋樑's ivory paper and brass | The first version's paper, ink and brick red |
| Band `--table` / `--table-2` | `#007b78` / `#008482` (hue 179°) | `#007a71` / `#00847a` (hue 176°, the banner's) | `#007a7a` / `#008484` (hue 180°, the old header's) |
| White on the band | 5.1:1 / 4.5:1 | 5.2:1 / 4.6:1 | 5.2:1 / 4.5:1 |
| Paper `--paper` / sheet | `#ecf1f1` / `#f9fbfb` | `#f3efe4` / `#fbf9f3` | `#f3f1eb` / `#faf9f6` |
| Ink | `#0e2627` | `#121c2e` | `#12161c` |
| Links `--accent` | `#006664` | `#00635c` | `#8c2f24` (brick red) |
| Seats | Pewter | Brass | Ink |
| Small labels `--metal` | `#4d6264` | `#6f5318` (dark brass) | `#4a505a` (ink grey) |
| Taiwan on the table | White | Pale brass | Paper white |
| Tropic line | `#ffffff` | `#f8e6ae` | `#f3e6a6` |

- **Brick red in `classic`.** It is the colour of links and of the focus
  ring, and nothing else. It is never a fill, and it does not touch the teal
  bands (links on a band are white). Gold is kept for thin lines only (the
  inlay lines, the tropic, the notice border).
- **The logo.** It is not changed. In the header it stands on the light
  header bar. On a band and on the roster table it stands on its round
  plate. The bands are now mid-tone, so the plate is lighter than before:
  85% sheet and 15% band colour (it was 60% and 40%). It is 4:1 against the
  band in all three.

### The switch

- `FRA_PALETTE=teal|warm|classic npm run build`. Nothing, an unknown value
  or the key of a removed scheme gives `teal`, with no attribute on `<html>`.
- `?palette=warm` (or `classic`, `teal`) previews a scheme in one browser
  tab. An unknown key, or the key of a removed scheme (also one a tab still
  remembers), is ignored.

### Checks

`tests/palette.test.ts`, for each of the three schemes: every text pair is
AA; white on both band colours is AA, and on the lit band it is under 4.7:1
(the band is not darker than it must be); every band and table colour is
within 3° of the brand teal's hue and fully saturated; the table top holds
`#008b8b` and `#00a89c` as they are; the plate, the tropic and the inlay
lines are 3:1 or better; `legacy/fra.css` still names `darkcyan`. Also: the
three differ in paper, ink, metal and links; brick red is in `--accent` only.

Screenshots: `docs/design/palettes/` (three schemes; the files of the removed
schemes are deleted).

## Note, 2026-12-23 (fifth): the layout of the home hero

The reading order of the fourth note stays: slogan, values, name, mission
line. This note is about layout only.

### Three parts

`.home-intro-inner` has three children, in reading order. All three stay
inside the page grid (`--wrap`), so the hero's left and right edges agree with
the header and the sections under it at every width.

| Part | Element | Holds |
|---|---|---|
| Head | `.home-intro-head` | slogan, values, rule, name, mission line |
| Stage | `.home-stage` | the table picture and the six value points |
| Foot | `.home-intro-foot` | two buttons |

The hero has no other text. It had a caption over the points, a founding
line and a guests line; these three were removed.

### Two columns, 1 to 3, the same in every locale

From 720 px the hero has a text column and a table column:
`minmax(268px, 1fr) minmax(0, 3fr)` with a 32 px gap. The table column holds
the table and its cards. No locale has its own column width.

| Window | Page grid | Text column | Table column | Text : table |
|---|---|---|---|---|
| 1280 px and wider | 1104 px | 268 px | 804 px | 1 : 3 |
| 1200 px | 1136 px | 276 px | 828 px | 1 : 3 |
| 1100 px | 1036 px | 268 px | 736 px | 1 : 2.75 |
| 1024 px | 960 px | 268 px | 660 px | 1 : 2.46 |
| 768 px | 704 px | 268 px | 404 px | 1 : 1.5 |

- 268 px is the least width of the text column (`--hero-text-min`). Under it
  the slogan, the name and the mission line do not set well. So the ratio is
  1 : 3 from 1200 px (but 1 : 2.9 between 1250 and 1279 px, where the gutter
  is still 32 px), and the table column gets less under 1200 px.
- Under 720 px the layout is one column.

### Layout at each width

| Width | Layout | The six points |
|---|---|---|
| under 720 px | One column: head, table, points, foot. The picture is wider than the column: its outer seats stand 18 px inside the screen's edges, and only its empty margin runs off the screen. 26 px above it. | A numbered list after the table |
| 720 to 999 px | Two columns: the head on the left, the table on the right. Under both: the points, then the foot. | A numbered list in two columns of three |
| from 1000 px (cards mode) | Head and foot in the text column. The stage in the table column, centred on the text column's height. | Place cards around the table: 1 to 3 on the left from back to front, 4 to 6 on the right |

Cards mode starts at 1000 px in every locale. The CSS holds its rules once.

### The six points at the table

- **What they are.** The six points of the 保守價值 page, not shortened. In
  the markup they are one list in the source's order. Only the CSS places
  them. They carry no link and no caption.
- **Each point has a seat, and each seat has a point.** The table has six
  seats, not sixteen as before: `HOME_CARD_SEATS` in `src/lib/round-table.ts`
  (240°, 180°, 120°, 300°, 0°, 60°). They stand evenly around the table, 60°
  apart: three on the left and three on the right, none at the head or the
  foot. The dotted ring stays, to join the six into one circle.
- **One projection: parallel.** The table top and the ring are plain
  ellipses and nothing converges. So the six seats all have the same radius
  (12 units), and their shadows the same size and offset. Before, front
  seats were drawn larger than back ones, which did not agree with the
  table. Depth shows in what is true in this projection: the back half of
  the ring and the back seats pass behind the table, the front ones in
  front; every shadow falls the same way; the side wall shows the table's
  thickness.
- **The ring lies on the floor.** The table's side wall drops 14 units
  (`EDGE`) below the table top, so the table stands on an ellipse centred
  at the table top's centre plus `EDGE`. The ring is centred on that bottom
  ellipse (`HOME_TABLE.RING_CY`) and has the same proportions, so the two
  are concentric. The seats, their shadows, hairlines, numbers and cards sit
  on the ring and moved with it.
  - Measured against the bottom ellipse, the floor between table and ring
    is the same all round. On screen the table top hides 14 units of it at
    the back. So the ring is 21.2 px from the table's top edge at the back
    and 30.9 px from its bottom edge at the front at 1440 px (18.6 and
    27.1 px at 1100 px, 16.8 and 24.4 px at 390 px).
  - The table's shadow lies on the same plane and fills that difference:
    a soft shadow (`.ht-floor`, blur 6, opacity .42, in `--table-edge`)
    reaches 14 units below the table's bottom edge, and a close shadow
    (`.ht-foot-shadow`) 6 units. The clear floor inside the ring then looks
    about as wide at the front as at the back.
  `HomeTable.astro` gives each seat two marks, and the CSS shows one:
  - a hairline (`.ht-tie`, 28 units) towards the card, in cards mode;
  - a number in a small circle on the seat (`.ht-num`), in the other layouts. The
    list items carry the same numbers in the same circle (a CSS counter).
- **Placement of a card.** In the units of the picture (800 × 520), scaled by
  the picture's width, so a card keeps its seat at every width. Left cards
  are right-aligned, right cards left-aligned. The two middle cards stand
  furthest out, so in ja and en they are narrower.
- **One picture width for every locale.** The cards need 254 px outside the
  picture, left and right together (`--sides`), in every locale. So the
  picture is `min(table column − 254px, 600px)` wide in all three: 550 px
  from 1280 px, 482 px at 1100 px. Only the split of the 254 px differs.

  | Locale | Type | Card width (middle cards) | Left part of the 254 px | Lines a card |
  |---|---|---|---|---|
  | zh-tw | 15 px | 10.2 em | 127 px | 1 or 2 |
  | ja | 15 px | 14.2 em (10.4 em) | 144 px | 2 (card 2: 3) |
  | en | 14 px | 14.4 em (10.6 em) | 140 px | 2 (card 2: 3) |

- **en.** 福和會 wrote no English version of the six points. The English home
  page shows a draft translation (`VALUE_POINTS_EN_DRAFT` in
  `src/lib/value-points.ts`). Nothing on the page marks it. It waits for the
  organisation's review: `docs/open-questions.md`, Q7. `VALUE_POINTS` still
  has no English, and the English 保守價值 page is not changed.

### The text column

Each locale's sizes fit its longest line into 268 px.

| Item | zh-tw | ja | en |
|---|---|---|---|
| Slogan | `clamp(38px, 4.3vw, 62px)`, two lines from 720 px (保守價值 / 並非守舊) | 36 px, three lines by phrase (保守的な価値は / 時代遅れでは / ありません); 30 px on two lines under 720 px | `clamp(30px, 2.9vw, 41px)`, two lines; its second sentence at 16 px |
| Values | 16 px | 16 px | none |
| Name | the wordmark, 52 to 76 px high | the same | the English wordmark, as wide as the column |
| Mission line | 18.5 px on one line (22 px under 720 px) | 22 px, two lines | 17 px, two lines for each sentence |
| Buttons | 15 px: 關於本會 (primary), 福和會成員 (secondary), in one row | the same | the same |

- ja: two lines at a size that reads as the first line need about 380 px. In
  268 px the slogan takes three lines at 36 px, broken by phrase.
- ja: the slogan, the mission line and the points break by phrase
  (`word-break: auto-phrase`, `text-wrap: balance` or `pretty`), so no line
  holds one or two characters alone.

### First screen

Measured in Chrome, with the 68 px header. The number is the lower edge of
the lowest item in the hero (the buttons).

| Locale | 1100 × 800 | 1280 × 720 | 1440 × 900 |
|---|---|---|---|
| zh-tw | 478 px | 504 px | 527 px |
| ja | 544 px | 550 px | 558 px |
| en | 545 px | 557 px | 565 px |

No page scrolls sideways at 320, 390, 768, 1024, 1100, 1200, 1280, 1440 or 1920 px.

### Checks

`tests/home-hero-order.test.ts`: the three parts and their order; the six
points are a list in the source's order; six seats, each with one hairline,
one number and one point, evenly spaced, three on each side, all with the
same radius and shadow; the ring's centre is the table top's centre plus half the side
wall; the English hero has exactly the six draft lines and no TW
Mandarin block; `VALUE_POINTS` has no English; the hero has no caption, no
source link, no founding line and no guests line; the two columns are
`minmax(268px, 1fr)` and `3fr` in both two-column layouts, with no rule for
one locale; one picture width; no rule pulls the stage out of the page grid;
one primary and one secondary button.

## Note, 2026-12-23 (fourth): the reading order of the home hero

The left column of the home hero now reads in the order of the earlier
website's slogan banner. Before, the name came first.

| Order | What | Element | Type |
|---|---|---|---|
| 1 | The slogan: 保守價值 並非守舊 | `p.slogan-headline` | 36 to 50 px (`clamp(36px, 3.6vw, 50px)`), light; 保守價值 at weight 500 in ink, 並非守舊 at weight 300 in the second ink. ja: 27 to 35 px. en: 28 to 37 px, with its second sentence at 17 px under it |
| 2 | The four values: 穩健 務實 傳承 發展 | `ul.slogan-values` | 16 px, in the metal colour, 18 px under the slogan. English has no values line |
| | A thin rule | the top border of the `h1` | 30 px above it and 30 px under it |
| 3 | The name: 福和會 | `h1.home-name` | The 魏碑體 wordmark, 52 to 70 px high (was 65 to 105 px). en: the English wordmark, 380 px wide at most |
| 4 | The mission line: 台灣與全球保守價值的聯繫橋樑 | `div.home-mission` | 17 px, 16 px under the name |

- **Two pairs.** The slogan and its values are the statement. Under the
  rule, the name and the mission line say who makes it. The rule used to
  stand above the mission line; it now stands between the two pairs.
- **The `h1` is still the name.** The name is the page's subject. The slogan
  before it is a paragraph, not a heading, so the page keeps one `h1` and no
  heading stands before it.
- **The markup has the same order as the eye.** Slogan, values, name and
  mission line are the four children of `.home-intro-head`, in that order,
  and no CSS `order` moves them. A screen reader reads them the same way.
- **After the four.** The table with the six value points, then the two
  buttons. See the fifth note for the layout.
- **Words.** The texts are those of `src/lib/slogan.ts`, not changed. ja and
  en have the same order with their own texts.
- **Checks.** `tests/home-hero-order.test.ts`.

## Note, 2026-12-23 (third): two more schemes, and a fix for the header name

### `warm-green`

> Replaced on 2026-12-23 by the sixth note: the site now has three schemes (`teal`, `warm`, `classic`), all with the organisation's teal as the primary colour. The text below is history.

The same idea as `warm` (橋樑's ivory paper and brass, blended with the logo),
but the primary colour is the green of Taiwan in the logo, not navy.

| Role | Value | From |
|---|---|---|
| Green lacquer `--table` / `--table-2` | `#1e4622` / `#2f6535` | The island's greens, `#347138` (hue 124°) and `#1b532c` (hue 138°): hue 126°. White on it: 10.7:1 |
| Links `--accent` | `#1b532c` | The island's dark green itself |
| Ink `--ink` / `--ink-2` | `#16211a` / `#4a5546` | A green-black, and an olive grey |
| Paper, sheet, linen, brass text, the seats, the tropic | as in `warm` | 橋樑 |
| Brass light `--inlay` | `#d2b066` | A little lighter than in `warm`, to stay AA on the green (5.2:1) |

How it differs from `green`: the paper is ivory, not a cool grey; the lacquer
is 10° warmer and lighter (`#1e4622`, not `#13341c`); the metal is brass, not
pewter; Taiwan on the table is a brass inlay.

### `classic`

> Replaced on 2026-12-23 by the sixth note: the site now has three schemes (`teal`, `warm`, `classic`), all with the organisation's teal as the primary colour. The text below is history.

The colours of the first version of this site, before 圓桌 (commit `c6927cc`):
paper `#faf9f6`, ink `#12161c`, brick red `#8c2f24`, rules `#d8d4cb` and
`#e6e2d9`, notice gold `#c9b458`. That version had no dark band, no table and
no seat, so those roles are filled from the same family:

| Role | Value | Adjustment |
|---|---|---|
| Sheet `--sheet` | `#faf9f6` | The first version's paper, kept for the header, the cards and the logo plate |
| Paper `--paper` / linen | `#f3f1eb` / `#e9e6dd` | One and two steps deeper, so a raised sheet still shows |
| Ink `--ink` / rules | `#12161c` / `#d8d4cb`, `#e6e2d9` | Kept |
| Ink lacquer `--table` / `--table-2` | `#1a1f27` / `#2c333e` | The ink, lifted a little: the dark bands, the table top, the buttons |
| Links `--accent` | `#8c2f24` | The brick red itself. 7.3:1 on paper. It is the only red on the page, apart from a faint brick light at the top of the dark bands |
| Gold `--inlay`, the seats | `#c9b458` | The notice gold becomes the metal: seats, inlay lines |
| Gold text `--metal` | `#6e5c1c` | A dark gold for small labels: AA on paper |
| Tropic `--mark-tropic` / meridians | `#dccb7c` / `#8f8a78` | Gold, and a warm grey |
| Taiwan on the table | `#fbfaf6` to `#a59f8e` | A paper inlay |

The logo stands on the sheet in the header, and on the paper-coloured plate
on the ink footer.

Both have the same switch (`FRA_PALETTE=warm-green`, `?palette=classic`, and
so on) and the same contrast checks, plus checks of their own in
`tests/palette.test.ts`. The comparison sheets now show six schemes (3 × 2;
the phone sheet six in a row), with 36 screenshots. In the README `warm` is
now named 暖藍, `warm-green` 暖綠 and `classic` 初版.

### The header name was cut off in Firefox and Safari

- **What was seen.** In the header and the footer, the right part of 會 and
  the bottom of the name were missing. Chrome showed the whole name.
- **The cause.** The cached file held the outlines in a `<symbol>`, and the
  page pointed to it with `<use>`. A symbol used this way makes its own
  viewport. It starts at 0,0 and is as large as the page's view box (274 ×
  86). But the page's view box starts at 24,7, because it is the ink box.
  So the symbol's viewport ended 24 units before the ink's right edge and 7
  units above its bottom edge, and Firefox and Safari clip to it.
- **The fix.** The file now holds a plain `<g id="n">`, which makes no
  viewport (`nameMarkFile()` in `src/lib/brand.ts`). The hero was not
  affected: it draws the outlines in the page.
- **Also made firm.** The shown box is the ink box plus 2 units on each side
  (the strokes of 會 end exactly on the ink's edge). The CSS sets both the
  height and the width from one height and the drawing's ratio, with
  `aspect-ratio`, `flex: none`, `max-width: none` and `overflow: visible`.
  Under 360 px the header name is 20 px high, so the menu button stays on
  the screen. The header name is 25 px high elsewhere, the footer 28 px
  (English 53 px), the hero 65 to 105 px.
- **Checks.** `tests/name-mark.test.ts`: the outlines lie inside the shown
  box with a margin, the file has no `<symbol>`, and the CSS has the fixed
  ratio and `flex: none`.

## Note, 2026-12-23 (later): a fourth scheme, `warm`, and the name as a wordmark

### The `warm` scheme

> Replaced on 2026-12-23 by the sixth note: the site now has three schemes (`teal`, `warm`, `classic`), all with the organisation's teal as the primary colour. The text below is history.

A fourth colour scheme joins green, blue and teal. It blends the colours of
the 橋樑 (Bridge) design direction (`docs/concepts/bridge/DESIGN.md`) with
the colours of the logo. Same roles, same switch (`FRA_PALETTE=warm`,
`?palette=warm`), same checks.

| Role | Value | From |
|---|---|---|
| Paper `--paper` / sheet `--sheet` / linen `--linen` | `#f3efe4` / `#fbf9f3` / `#e9e3d3` | 橋樑's ivory `#F7F5EE`: the sheet is a little lighter, the paper a little deeper, so a raised sheet still shows |
| Ink `--ink` / `--ink-2` | `#121c2e` / `#4b5466` | 橋樑's ink and muted. 14.8:1 and 6.6:1 on paper |
| Navy lacquer `--table` / `--table-2` | `#14263d` / `#234566` | Between 橋樑's navy `#16233B` (hue 219°) and the globe's navy `#032d46` (hue 202°): hue 214°. White on it: 15.3:1 |
| Links `--accent` | `#17496b` | The globe's mid blue `#1b6890`, made deeper. 8.3:1 on paper |
| Brass light `--inlay`, the spheres | `#c9a45a` | 橋樑's brass light. Thin lines on the lacquer, the seats |
| Brass text `--metal` | `#6f5318` | 橋樑's brass text `#7D5E1C`, a little darker: 6.2:1 on paper, 5.8:1 on the hero floor |
| Meridians `--mark-grid` / tropic `--mark-tropic` | `#a48d55` / `#e3c27a` | Brass on the navy table top |
| Rim `--rim` / `--rim-2` | `#ddd6c4` / `#b9ae93` | Ivory text on the lacquer |

- **Brass is the metal of this scheme.** In the other three the metal is
  pewter. Here the seats, the inlay lines, the meridians and the tropic are
  brass, and Taiwan on the home table is a brass inlay on a navy top. The
  roster table is navy with brass seats, and the logo sits on its ivory plate.
- **Brass and small text.** 橋樑's brass `#A9842F` is 3.2:1 on ivory, so it
  is never used for text. Small brass text uses the dark brass `--metal`,
  which is AA. Brass light on the navy is 6.5:1.
- **Checks.** `tests/palette.test.ts`: the same contrast pairs; the lacquer's
  hue lies between the two navies; the metal is brass; the paper is warm; no
  green or teal is left in the block.

The comparison sheets in `docs/design/palettes/` now show four schemes in a
2 × 2 layout (the phone sheet: four in a row), with 24 screenshots.

### The name as a wordmark

The NPO's standard typeface is 魏碑體. The name 福和會 now stands as a
wordmark in that typeface where it is used as a name. On English pages the
English name, "Formosa Republican Association", stands as the blackletter
wordmark of the earlier website.

- **The data.** `NAME_MARK` in `src/lib/brand.ts`: three outlines (福, 和,
  會) from the earlier website's `images/FRAnameCH.svg`. `NAME_MARK_EN`: two
  outlines from `images/FRAnameEN.svg`, with the even-odd fill rule. Only the
  path data, the view box and the fill rule are kept. The outlines have no
  colour of their own: they take the text colour (`fill: currentColor`), so
  they follow each colour scheme. They are never stretched, and take no
  shadow or effect.
- **The component.** `src/components/NameMark.astro`. The picture is
  `aria-hidden`; the name is still in the HTML as text (`.sr-only`), for
  screen readers and search engines. The header and the footer point to a
  cached file with `<use>` (`/name-mark.svg`, `/name-mark-en.svg`), so each
  page carries about 200 bytes for it. The home hero draws the outlines in
  the page, so the `h1` needs no second file.

| Place | zh-tw | ja | en |
|---|---|---|---|
| Header, beside the logo | 福和會 wordmark, then "FRA Taiwan" as text | the same | the same |
| Home hero, the `h1` | 福和會 wordmark | 福和會 wordmark; the text is 福和会 | English wordmark; the text is "Formosa Republican Association" |
| Footer | 社團法人 in small text, then the 福和會 wordmark | 福和會 wordmark; the text is 福和会 | English wordmark |

- **One name on English pages.** The English wordmark is the large name (the
  hero) and the sign-off (the footer). 福和會 stays small beside the logo in
  the header, with the short name "FRA Taiwan" as text. The header does not
  use the English wordmark: it has two lines, and at the header's height
  (about 30 px) its letters are about 7 px high and cannot be read.
- **Changed text on en.** The hero's `h1` read "FRA Taiwan" and the footer's
  name read "FRA Taiwan". Both now read "Formosa Republican Association",
  which is what the wordmark spells. `SLOGANS.en.name` is still "FRA Taiwan",
  for the header and the slogan block on inner pages.
- **Not used** in menus, headings such as 福和會成員, breadcrumbs, the page
  `<title>` or body text. There the name is a word in a sentence, set in the
  page's own type.
- **Sizes.** Header: 24 px high (about 76 px wide) at every width; before, the
  text was 18 px (17 px on a phone). Footer: 27 px high (English: 52 px).
  Hero: 62 to 100 px high (`clamp(62px, 7vw, 100px)`), about 197 to 319 px
  wide; the English wordmark is as wide as the text column, 448 px at most.
- **The hero.** 魏碑體 is a heavy brush face, and the type it replaces was
  very light and up to 124 px. So the name is now smaller and takes less
  width, its left edge is the ink's own edge (it lines up with the slogan),
  and there is more room under it (30 px, was 20 px) before the slogan line.
  The slogan, the value words and the table are not changed.
- **Checks.** `tests/name-mark.test.ts`: the outlines by hash, the two files,
  and each wordmark with its text in the header, the hero and the footer of
  each language, and that it is nowhere else.

## Note, 2026-12-23: three colour schemes and the preview switch

> Replaced on 2026-12-23 by the sixth note: the site now has three schemes (`teal`, `warm`, `classic`), all with the organisation's teal as the primary colour. The text below is history.

The site now has three colour schemes for the NPO to choose from. This
replaces the line "One palette, green" in the note of 2026-12-22 below. The
layout, the type and the logo are the same in all three.

| Scheme | Where the colour comes from | Lacquer `--table` | Links `--accent` | Paper `--paper` | Ink `--ink` | Tropic `--mark-tropic` |
|---|---|---|---|---|---|---|
| `green` (default) | The island in the logo, `#1b532c` | `#13341c` | `#1b532c` | `#ebeee9` | `#132116` | `#a8d4b0` |
| `blue` | The globe in the logo: `#032d46`, `#1b6890`, `#5195c2` (hue 201° to 204°) | `#0e3146` | `#114d71` | `#eaeef0` | `#122028` | `#a9d0ea` |
| `teal` | The earlier website: its header is `darkcyan` `#008b8b`, its menu hover is `teal` `#008080` (`legacy/fra.css`, hue 180°) | `#093c3e` | `#00696b` | `#e9eeee` | `#102829` | `#a3dcd0` |

**How blue and teal are built.** Each one sets every colour token of the
green block, role for role: paper, sheet, ink, rules, lacquer, rim, pewter,
shadows, the glow on the dark bands, the paper grain, and the gradients of
the home table, the roster table and the seats. Each colour takes the
scheme's hue and keeps the lightness of the green one, so every text pair
has about the same contrast in all three. Three things are set by hand:

- `teal`: the dark tones are a little lighter than in green, so the teal
  reads as teal and not as a second green. The source colour `#008b8b` is
  too bright for a wide dark band and too light for small text (3.5:1 on
  paper), so links use a darker teal, `#00696b` (5.5:1).
- `teal`: the tropic line is a pale aquamarine, after `mediumaquamarine` in
  the earlier site's CSS.
- `blue`: the tropic line is the logo's light blue, made pale.

**Where the colours live.** Only in `src/styles/tokens.css`: the base
`:root` block is green, then `:root[data-palette="blue"]` and
`:root[data-palette="teal"]`. `base.css` and the SVG of `HomeTable.astro`
and `RoundTable.astro` use only these custom properties (and plain white),
so nothing else changes with the scheme. `src/lib/globe.ts` holds shapes
only, no colour. The logo, `/favicon.png`, `/apple-touch-icon.png` and
`/og-image.png` are the same in every scheme. The logo plate on dark
surfaces is the scheme's own sheet colour.

**How a scheme is selected** (`src/lib/palette.ts`):

- **At build time.** `FRA_PALETTE=green|blue|teal npm run build` writes
  `data-palette` on `<html>` (`BaseLayout.astro`). Nothing set, or an
  unknown value, gives green, with no attribute.
- **In the browser: the preview switch. Temporary.** A page opened with
  `?palette=blue` (or `teal`, `green`) shows that scheme. The browser tab
  remembers it in `sessionStorage` (key `fra-palette`), so every next page
  in that tab uses it too. Closing the tab ends it. There is no visible
  control. Unknown values are ignored. The code is one small inline script
  in `<head>`, before the stylesheet, so the page never shows the other
  scheme first.

**To remove after the choice is made:** `PALETTE_PREVIEW_SCRIPT` in
`src/lib/palette.ts`, its `<script>` in `BaseLayout.astro`, and the
"preview switch" tests in `tests/palette-switch.test.ts`. Then either make
the chosen block the base `:root` block and delete the other two, or keep
the blocks and set `FRA_PALETTE` in the deploy.

**Checks.** `tests/palette.test.ts` runs the contrast pairs (AA or better)
on all three schemes. It also checks that blue and teal set exactly the
colour tokens green sets, that their lacquer and links have the source hue
within 6°, and that no colour of another hue is left in their blocks.
`tests/palette-switch.test.ts` checks `FRA_PALETTE`, the preview script and
the built pages.

**Comparison material.** `docs/design/palettes/`: 18 screenshots, three
comparison sheets and a README in TW Mandarin with the preview addresses.
`node docs/design/palettes/shoot.mjs` makes them again after a build.

## Note, 2026-12-22: the NPO's decisions

The NPO looked at the five design directions and chose 圓桌 and 橋樑 (The
Bridge). It also said that **its logo is a registered mark and cannot be
changed**. The decision: 圓桌 is the base, and the best part of 橋樑
(the Taiwan / US / Japan columns) moves into the 圓桌 home page.

What changed on this date:

| Subject | Now |
|---|---|
| Logo | The registered logo, `src/images/logo/FRAlogo.png`, unchanged, everywhere a logo stands: header, footer, roster ring, browser icon, phone icon, share image. See "The logo". |
| The redesigned mark | Withdrawn and removed from the code. Its description is kept below under "History: the proposed mark" so the reasons are not lost. |
| The globe table | Stays on the home page as an illustration only. It never stands in a logo's place and never carries the letters FRA. |
| Colours | One palette, green, tuned to colours sampled from the logo. The navy colourway and the `FRA_PALETTE` switch are removed. See "Colour". (Changed on 2026-12-23: see the note above.) |
| Home page | A new section, 國際夥伴交流, after the newest events. See "The alliance section". |

Where this note and an older paragraph disagree, this note is right.

## The logo

- **The file.** `src/images/logo/FRAlogo.png` (628 × 645, clear background).
  `src/lib/brand.ts` names it. The other copy, `src/images/FRAlogo.png`, has a
  black background and is not used.
- **The rule.** The site never redraws, recolours, crops or stretches the
  logo. Every use is the whole file, only made smaller. No filter and no
  shadow on the logo itself.
- **On light surfaces** (the header) the logo stands on the sheet as it is.
- **On dark surfaces** (the footer, the roster table) the logo sits on a
  light round plate (`.logo-plate` in `base.css`). The edge of the logo's
  globe is very dark navy (`#01172a`), and it would be lost on the pine
  lacquer. The plate is the sheet colour with a thin ring, like a place
  marker on the table.
- **Files made from the logo** (`src/lib/brand-images.ts`, at build time):
  `/favicon.png` (96 px, clear background), `/apple-touch-icon.png` (180 px,
  white background) and `/og-image.png` (1200 × 630, the logo in the middle
  of a white card). A page with its own photo (events, articles) keeps that
  photo as its share image; every other page uses `/og-image.png`.
- **Checks.** `tests/brand.test.ts` checks the proportions of every logo
  image, the icon files, and that no code of the old mark is left.

## The alliance section

國際夥伴交流 on the home page shows 福和會's real work with partners in Taiwan,
the United States and Japan. The idea comes from the 橋樑 concept (the three
columns under its bridge). Here it is drawn in the 圓桌 language: each column
is a place at the table. The line on top is the table's edge, a seat sits on
it, then the partner's name in the large light type of the hero. The newest
event of each column shows its photo as a print.

- **Where the items come from.** One optional line in an event's
  `event.yaml`: `alliance: tw`, `alliance: us` or `alliance: jp`
  (`src/content/schema.ts`). `src/lib/alliance.ts` sorts by date and shows the
  newest 3 of each column, with a count line. For a new event, the maintainer
  writes that one line in the new `event.yaml`. The home page is never edited.
- **What the values mean.** `tw`: held in Taiwan with guests from several
  partner countries. `us`: with partners from the United States. `jp`: with
  partners in or from Japan. One event goes in one column, so no event is
  shown twice. 18 events carry the field today (3, 6 and 9).
- **Languages.** Titles come from the event's own text. When an event has no
  Japanese or English text, its TW Mandarin title is shown with
  `lang="zh-Hant"`, and one short line above the columns says so. This is
  the rule the rest of the site uses.
- **Place on the page.** After 最新活動 and before 座上賓: first the newest
  events, then the work with partners, then the guests by place.
- **Checks.** `tests/alliance.test.ts`.

## The concept

The design shows 福和會 as a round table: people who sit down together, with
guests from Taiwan, the US, Japan and beyond. At a round table nobody sits at the
head. People sit as equals and talk. So the site puts **people** first:

- the directors and supervisors sit around the table;
- the guests named in event reports are shown by where they came from;
- each event page says who was at the table.

The tone is a serious policy forum: calm, confident, well connected. It is not
a newspaper.

## Design system

### Colour

**Since 2026-12-23 the primary colour is the organisation's standard teal,
in three schemes (`teal`, the default, `warm` and `classic`). See the sixth
note at the top for the values in use. The tables below describe the earlier
green scheme and are history.**
Colours sampled from `FRAlogo.png`:

| In the logo | Sampled colour |
|---|---|
| The island, mean | `#347138` (forest green, hue 123°) |
| The island, dark parts | `#1b532c` (hue 137°) |
| The globe, deep navy | `#032d46` |
| The globe, mid blue | `#1b6890` |
| The globe, light blue | `#5195c2` |

The page's values (`src/styles/tokens.css`):

| Name | Hex | Use | From the logo |
|---|---|---|---|
| Pine lacquer `--table` | `#13341c` | The table, the 座上賓 band, the footer, title bands | The island's dark green, made deeper; same hue (136°). White on it: 13.7:1 |
| Lacquer in the light `--table-2` | `#22502f` | Gradients on dark bands | Same hue |
| Links `--accent` | `#1b532c` | Links, current text | The island's dark green itself. 7.7:1 on paper |
| Paper `--paper` | `#ebeee9` | Page background | A light grey with a little of the green |
| Sheet `--sheet` | `#f8f9f6` | Header, cards, the logo plate | |
| Ink `--ink` / `--ink-2` | `#132116` / `#4a5850` | Text. 14.3:1 and 6.4:1 on paper | |
| Pewter `--metal` | `#536256` | Seats, small labels. 5.5:1 on paper | |
| Rim `--rim` / `--rim-2` | `#c6d2c9` / `#9fb29f` | Text on the lacquer | |
| Tropic `--mark-tropic` | `#a8d4b0` | The dashed line on the home table: the one light accent | |

Before this date the green sat between the logo's green and the teal of the
old website (pine `#133428`, links `#1d5541`, hue about 158°). Next to the
real logo that green looked a little blue. Every green moved 21° towards the
island's hue. The logo's blue is not used on the page: the blue globe is the
logo's own, and mid blue next to green reads as party colours in Taiwan.
`tests/palette.test.ts` checks contrast (AA or better) and that the lacquer
keeps the island's hue within 5°.

The table below gives the old navy values, kept as history. The names
(lacquer, porcelain, pewter) still describe the roles.

The first palette also came from the FRA logo.
Round 4 used aubergine and plum; next to the blue and green globe they looked
like a different brand.

| Name | Hex | Use |
|---|---|---|
| Lacquer | `#0d2032` | The table, the 座上賓 band, the footer. The ink navy at the dark edge of the globe. |
| Lacquer in the light | `#1a3a56` / `#2d5476` | The lit side of the table and of the dark bands (gradients only) |
| Porcelain | `#eceff0` | Page background: a cool light grey, with a fine grain |
| Sheet | `#f8f9f9` | Raised paper: the header, the place card on event pages, the support block, menus |
| Ink | `#0f1c28` / `#4b5866` | Main and secondary text (14.9:1 and 6.3:1 on porcelain) |
| Harbour ink | `#1d4466` | Links and current text (8.8:1 on porcelain) |
| Pewter | `#535f6b`, sphere `#e7ecf0` to `#3f4e5e` | The one accent: seats, marks, small labels (5.7:1 on porcelain) |
| Rim | `#c3ccd5` / `#9fadba` | Text on the lacquer (10.2:1 and 7.2:1) |

Why these colours:

- With the original logo, the globe's own blue and green appear only in the
  logo and in the photos. The proposed new mark (see "Identity") has no blue
  or green at all.
- Mid blue and bright green are left out of the page on purpose. In Taiwan
  they read as the colours of the two big parties. Deep lacquer navy, pewter
  and porcelain read as an institution's colours, not a party's.
- The accent is a metal, not a hue. It is the inlay of the table.

### Depth

The round-4 pages were flat. Now the page is made of materials:

- **The hero table** is the roster's ring seen at an angle, drawn as a quiet
  illustration, not a 3D render: a low lacquer table resting on the page,
  one soft gradient per surface, a thin pewter inlay, and shadows that touch
  what casts them. The six places around it are the site's seat mark (pewter
  spheres, all the same size) on a dotted ring, each with a contact shadow.
  The table top is a globe laid flat: the meridians and the dashed
  Tropic of Cancer are inlaid in the
  lacquer, and Taiwan is a pewter inlay at the centre (`src/lib/globe.ts`).
  It is an illustration, not a logo.
- **Paper grain**: one tiny SVG noise tile (`--grain` in `tokens.css`), drawn
  by the browser. No image file.
- **Photos lie on the page as prints**: a 2 px corner and a soft shadow
  tinted with the lacquer (`--shadow-print`).
- **One raised sheet per page at most**: the 在座來賓 place card on event pages,
  the CTA block, the support block.
- **Light**: the hero has a lamp above the table; the dark bands are lit from
  the top left, like the globe.
- **Title band**: on inner pages (listings, year pages, 大事紀, 成員, 出版品,
  保守價值, 左右大測驗, day pages) the page title sits on a full-width band of
  the lacquer, in white. Event pages use their cover photo instead.
- **Type scale**: the name in the hero is up to 124 px at weight 200; page
  titles up to 84 px. Body text stays 15–17 px.

### Type

- **Sans** (PingFang TC, Hiragino Sans for Japanese) is the voice of the site:
  headings, names, navigation. Large headings use light weights (200–300).
  Names use 500.
- **Serif** (Songti TC, Hiragino Mincho for Japanese) is only for long
  reading: event reports, articles, 十分鐘知天下 sentences.
- No web fonts. Only the fonts the system already has. On Windows,
  Microsoft JhengHei has no weight under 300, so large headings look a
  little heavier there. We accept this to keep the pages light.

### Grid

One wrap of 1200 px with a 16 / 32 / 48 px gutter (phone / tablet / wide).
Every block starts on the same left edge. Content is left aligned.

### Key components

- **The seat.** A small pewter sphere, lit from the top left like the globe
  (`--seat`). It marks a person, the current section in the header, the
  current tab, the current year, and each line of the timeline. It is the
  round table in its smallest form.
- **RoundTable** (`src/components/RoundTable.astro`). The 22 people of the
  roster around the registered FRA logo (on a light plate), in roster order, clockwise from the top. The
  names are a real list of links. It is used on the roster page only. When
  the space is under 500 px wide, the roster shows the cards under the ring.
- **HomeTable** (`src/components/HomeTable.astro`). The home hero shows the
  table as a picture only: a lacquer table at an angle, its top a
  globe with Taiwan at the centre, and six seats (`HOME_SEATS`, one for each value point), no names, no 已故 marks, no member
  count. It does not read the people data,
  so the home page never changes when the members change. It is
  `aria-hidden`. One link under it, 福和會成員 / 会員 / Board Members, leads
  to the roster. A test checks that the hero has no member names and no
  number.
- **The hollow seat means one thing.** A hollow circle marks a member who has
  died, and nothing else on the site. It always comes with a visible word:
  已故 / 故人 / In memory under the name on the ring, and the date of death on
  the roster card. Tabs, the menu, the timeline and the footer use filled
  dots or no mark.
- **Guest list** (`src/lib/at-the-table.ts`). A hand-made list of 27 people from
  10 events. Every entry keeps the exact words of the report it comes from.
  `tests/at-the-table.test.ts` checks the name, role and place against those
  words. Names and roles are shown as the report writes them, with the event
  date. Names stay in TW Mandarin and carry `lang="zh-Hant"` on ja and en.
- **Two kinds of entry.** 座上賓 (22 people) lists only people who came to
  福和會's own events. People a delegation met abroad (5, among them the
  hosts of the 2023 visit to Japan) are a separate, smaller group, 出訪交流.
  A test fails if an entry whose report says 拜訪 or 拜會 is marked as a guest.
- **Support block** (`HomeSupport.astro`). The donation account, email and
  phone, read from `src/lib/contact.ts`, the same values the footer prints.
  No membership levels or amounts: the site has none.
- **Fonts per language.** TW Mandarin text inside a ja or en page
  (`lang="zh-Hant"`) uses the TW faces, not the Japanese ones. English pages
  put a Latin face first. Windows falls back to Microsoft JhengHei.
- **Agenda row** (`EventCard.astro`). The date large on the left, the title,
  the guest names and a coverage count in the middle, the photo on the right.
- **Block title.** A light serif heading under a short rule in the table's colour. No seat stands before a heading (tenth note).

### Motion

One moment only: the seats (and, on the roster, the names) appear one by one
around the table. It is off when the reader asks for reduced motion.

## The globe on the home table

`src/lib/globe.ts` draws it, and `HomeTable.astro` is its only user. The
paragraphs below on the lines, the islands and Taiwan's outline still hold
for this drawing. `tests/globe.test.ts` checks them: the shapes lie within
Taiwan, 澎湖, 綠島 and 蘭嶼 (never 金門 or 馬祖), and the built picture has no
letters, no logo image and is hidden from screen readers.

## History: the proposed mark (withdrawn 2026-12-22)

**Withdrawn.** The NPO's logo is a registered mark and cannot be changed, so
this proposal is not used. `markSvg()`, `FraMark.astro`, `/fra-mark.svg`,
`/fra-mark-dark.svg`, `/favicon.svg`, `BRAND_LOGO`, `BRAND_PALETTE` and the
`FRA_PALETTE` switch are removed. `src/lib/identity.ts` became
`src/lib/globe.ts` and keeps only the globe for the home table. The text
below is the record of the proposal as it was written; file names in it are
the old ones.

This was a proposal. The NPO did not approve it. The original logo is kept.

**The idea.** The original logo has three things: a globe, Taiwan, and the
letters FRA. The new mark keeps the same three and redraws them as flat
shapes: a navy globe seen from straight above Taiwan, thin meridians, one
dashed line for the Tropic of Cancer, and Taiwan in light grey at the centre,
with 澎湖, 綠島 and 蘭嶼. FRA is set beside the globe,
not on top of the island, so the island's shape stays clear. The home table
uses the same globe as its top, so the logo and the main picture are one idea:
the people sit around Taiwan in the world.

**The versions.** One function, `markSvg()` in `src/lib/identity.ts`, makes
every version. No image file is drawn by hand and no font is needed (FRA is
drawn as paths). `FraMark.astro` puts it inline; `src/pages/fra-mark.svg.ts`
and `src/pages/favicon.svg.ts` build it as files.

| Version | Use | What it is |
|---|---|---|
| Full mark | 40 px and up (the header is 40 px; it still reads) | navy globe, meridians, the tropic, Taiwan, 澎湖, 綠島, 蘭嶼 |
| Primary mark | the identity sheet, print | full mark + FRA |
| Header lockup | every page | `/fra-mark.svg` (one cached file, so each page adds under 300 bytes) + 福和會 / FRA Taiwan as text |
| Small mark | favicon, 32 px and under | the globe and the main island only, a little larger, a thin ring |
| One colour | the roster ring, one-ink print | the globe in one colour, the islands and the lines cut out |

**The lines: meridians and the Tropic of Cancer.** The view is centred on
Taiwan (121°E, 23.7°N), so the meridians are true. But Taiwan is drawn about
25 times larger than the globe's scale, so no true parallel could cross the
island in the right place. There are no parallels. The one cross line is the
Tropic of Cancer (23.44°N), placed on the island's own scale where it really
crosses: near 嘉義, 45% of the way up from the south tip. It is the one line
that is true for the enlarged island. It is dashed, light over the sea and
navy over land. We chose this over two other options (the same globe
with no tropic, and a zoomed map with a true 1° grid); the comparison sheet
shows all three.

**The islands.** Taiwan and 澎湖 always, at their true place and size next to
each other; 綠島 and 蘭嶼 too. No other island group is drawn. The
shapes are in `TAIWAN` and `ISLANDS` (`src/lib/identity.ts`), all from the
same data. `tests/identity.test.ts` turns every shape back into longitude
and latitude and checks that it lies within Taiwan, 澎湖, 綠島 or 蘭嶼, so a
data update cannot add Kinmen or Matsu without a failing test.

**Sizes.** From 40 px up: the full mark, with the lines and all four island
groups. (At 48 px 綠島 and 蘭嶼 are only specks, but they are in the right
place, and they read from about 100 px.) At 32 px and under: the small mark,
with no lines and no small islands, because they become 1 px noise.

**Colours** (navy values; green: disc `#133428`, meridians `#93ad9f`,
island `#eef3ee`, letters `#13211b`, tropic `#a8d4bf`). Navy `#0d2032` (the site's lacquer), meridians `#8fa3b6`
(pewter), the tropic `#d8e0e7` over the sea and navy over land, island `#eef2f5` (porcelain), letters `#0f1c28` (ink). The letters
are 14.9:1 on porcelain. Blue and green are left out on purpose: in Taiwan
they read as the colours of the two big parties. The globe reads as a globe
from its shape and its lines, so it needs no blue.

**Taiwan's outline.** It is not drawn by hand. It comes from Natural Earth
1:10m (public domain), via the npm package `world-atlas` 2.0.2,
`countries-10m.json`, Taiwan's largest polygon (404 points). It is projected
true to scale at 23.6°N and simplified with Douglas-Peucker to 110 points
(`TAIWAN.fine`, for the table and large sizes) and 32 points (`TAIWAN.small`,
for the favicon). The repo's other copy, `docs/concepts/bridge/build/coast.json`,
is 1:50m with 24 points, too coarse for a logo.

**Switching back.** `BRAND_LOGO` in `src/lib/identity.ts` decides which logo
the site shows. Set it to `'original'` to go back to `FRAlogo.png`
everywhere (header, roster ring, no SVG favicon). The footer keeps its seat
mark in both cases, because its markup has a 1.5 KB budget. The original
files `src/images/logo/FRAlogo.png` and `src/images/FRAlogo.png` are not
changed. The home table and the roster table keep the globe top only with the new
mark; with `'original'` the roster table has no meridians, and the home
table keeps its globe top.

### Colourway: green (default) and navy (history)

Since 2026-12-22 there is one palette and no switch; see "Colour" at the top.

The site ships green, a colour the NPO's readers already know. Navy stays as an
alternative behind the same switch.

- **Where it comes from.** The NPO's own greens: Taiwan's forest green in the
  original logo (about `#206030`), and the teal of today's website (`teal`
  `#008080`, `darkcyan`, and the slogan's `#00A89C`).
- **How it is tuned.** The hue sits between the two, and it is as deep and
  quiet as the navy: a pine lacquer `#133428`, paper with a little green in
  it `#ebeee9`, pewter with a green cast `#53625a`, ink `#13211b`, links
  `#1d5541`. The one light note is the pale mint Tropic of Cancer `#a8d4bf`,
  a calm echo of the website's aquamarine. No bright or saturated green, so
  it does not read as a campaign colour. It stays clearly green, unlike 黑潮's
  blue-teal sea.
- **The switch.** `BRAND_PALETTE` in `src/lib/identity.ts` (default
  `'green'`). With `'green'`, `<html>` gets `data-palette="green"`, which
  turns on the second block in `tokens.css`, and the mark, `/fra-mark.svg`,
  `/fra-mark-dark.svg` and `/favicon.svg` use `MARK_COLOURS.green`. With
  `'navy'` the attribute is left out and the first block applies. For a
  one-off navy build, set `FRA_PALETTE=navy` when you run `astro build`.
- **Small marks on dark.** At 32 px and under, a dark disc would vanish on
  the lacquer. So on a dark surface the small mark turns over: a light disc
  with Taiwan in the lacquer colour (`surface: 'dark'` in `markSvg`). The
  footer shows it, from one cached file, `/fra-mark-dark.svg`.
- **Checks.** `tests/palette.test.ts` checks the main text pairs (AA or
  better) and the mark in both palettes, and that green sets every colour
  token that navy sets.

## Page types

| Page | What it does |
|---|---|
| Header | A raised sheet: the registered logo, the name, the four sections, the three languages in plain words. On a phone: logo, languages and a menu button. Escape or a tap outside closes the menu; Escape puts focus back on the button. |
| Home | 1. The room: slogan, values, name, mission line (in this order since 2026-12-23), the table in perspective with the six value points of 保守價值 at it (en shows a draft translation), and two buttons (about, members). On a phone the table comes after the mission line. 2. 本會工作. 3. Newest events: one lead, three agenda rows. 3b. 國際夥伴交流: three columns (Taiwan, the US, Japan), filled from the events. 4. 座上賓 on the lacquer band: guests by place, then 出訪交流. 4b. 支持福和會. 5. 十分鐘知天下 and 保守觀點. |
| Section listing and year pages | Large title on the lacquer band, a count line, the year row, then agenda rows. |
| Event page | Date and title, a wide cover photo as a print, the report in serif. Beside it: 在座來賓 on a place card, 相關報導 (printed once), and a link to the photos. Then the gallery. |
| 關於本會 | Three tabs under one head band. 關於本會: the name, the mission line, the six value points and a sheet of facts, then the timeline by year. 福和會成員: the round table, then the people in groups by role. 出版品: cover cards in three groups. See the ninth note. |
| 保守價值 | Title, the six points with seats, the text, then the opinions in two columns. |
| 左右大測驗 | Title and intro above the tabs, then the questions, each opened by a rule. |
| 十分鐘知天下 | The archive as a grid of dates under the year row. A day page groups news by region, with the country in a pewter column. |
| Article | Tabs, date, title, the text in serif. |
| Footer | The lacquer again, lit from the top left: the registered logo on a light plate, the name, contact and donation account, the two social links. |

## Also fixed

On event pages the media names were printed twice: as plain text at the end of
the report and as links under 相關報導. The cause was the first migration: it
copied every `<p>` of the old article, including the `<p>` that holds a press
link. `scripts/migrate-legacy.mjs` now skips those, 264 copied labels were
removed from 35 files, and `tests/event-press-labels.test.ts` keeps them out.
