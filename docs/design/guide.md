# Design guide

Read this before you add a page or change one. It holds the rules of the
site's design, 圓桌 (The Round Table). Each rule has one line of reason and
the name of the token or component, so you can find it in the code.

[`roundtable.md`](roundtable.md) is the longer record: how each part was
worked out, with numbers and dated notes. When the two differ, this guide
holds the rule.

Limits used in every section:

| What | Least contrast |
|---|---|
| Text | 4.5:1 |
| Large text (24 px and more, or 19 px bold) | 3:1 |
| Graphics that carry meaning (marks, lines of a control, the focus ring) | 3:1 |

`tests/palette.test.ts` checks these.

## 1. Brand

| Rule | Why | Where |
|---|---|---|
| The logo is never changed: not recoloured, not stretched, not cropped, no filter, no frame. | It is a registered mark. | `src/images/logo/FRAlogo.png`, `.brand-mark` |
| On a dark band the logo stands on a round light plate. The plate is flat: no shadow, no rim. | The dark edge of the logo's globe is lost on teal. | `.logo-plate` (footer, roster table) |
| The logo, the favicon and the share image are never changed. | They are the organisation's own marks. | `src/lib/brand.ts` |
| The name 「福和會」 is the fixed 魏碑體 drawing. The English name is the fixed blackletter drawing. Set the height only; the width follows. | They are drawings, not fonts. No font can set other words in them. | `NameMark.astro`, `NAME_MARKS` in `src/lib/brand.ts` |
| The drawings are used for the name only: the header, the home hero's banner, the 關於本會 head, the footer. All other text uses the site's type. |
| The header lockup is the logo and the name. On TW Mandarin and Japanese pages: 福和會, with "FRA Taiwan" under it. On English pages: the English name in blackletter, two lines, alone, as tall as the logo (40 px; 28 px on a phone, less under 375 px). The header has the same height in every language. | An English reader sees the English name. | `SiteHeader.astro`, `.brand-name-en` | The name stays one clear mark. | `.name-mark` |
| The home hero shows the name as the banner: white name, banner teal `#00a397`, 45° stripes cut out of the bottom left and top right corners, no logo inside. | It is the cloth banner in digital form. The stripes are cut-outs, so they match the ground in every scheme. | `h1.home-name.home-name-mark`, `--banner`, `--bn-w` (8 px), `--bn-gap` (5 px) |
| The banner is the only teal block in the hero's text column. | Two teal blocks would compete. The primary button is dark for this reason. | `.home-intro .home-links a:first-child` |

![The home hero: slogan, values, the banner, the mission line, two buttons, and the table](guide/home-hero.webp)

## 2. Colour

| Rule | Why | Where |
|---|---|---|
| The primary colour is the organisation's teal. Every band and table colour is within 3° of it. | The site must look like the printed material. | `--table`, `--table-2`, `--sv-top-*`, `--sv-side-*` |
| The site has one colour scheme, teal. Its colours are the tokens of the `:root` block. | A page never names a colour; it names a token. | `src/styles/tokens.css` |
| Never write a colour in a component. Use a token. The banner teal and pure white on it are the two exceptions. | One place to change a colour, and the contrast tests see it. | `tokens.css` |
| `--table` is the band teal (head band, 座上賓, footer). `--sv-top-*` is the table's top in the picture. They are close but not equal. | A band carries white text (4.5:1). The table top is a picture and may be brighter. | `--band-ground`, `HomeTable.astro` |

The main colours:

| Part | Colour |
|---|---|
| Ground (`--paper`, `--sheet`) | cool grey-green |
| Accent (`--accent`) | a deeper teal |
| Seat (`--sv-pewter-*`) | pewter |

Two more schemes were tried (warm, classic). They are kept as a record in `docs/design/palettes/`.

## 3. Type

| Rule | Why | Where |
|---|---|---|
| Serif for display, sans for reading. | A formal voice for titles, easy reading for long text. | `--display`, `--sans` |
| Display text is the list in `base.css`: page and block titles, the slogan, the mission line, event and card titles, the large date, year numbers, lead entries, names on the roster, the six points, quotations, headings inside a body. | One list, so nobody chooses by eye. | the `:is(...)` rule near the top of `base.css` |
| Everything else is sans: body text, menus, buttons, breadcrumb, meta lines, captions. | | `body` |
| A new kind of display text must be added to the list in `base.css` **and** in `integrations/display-text.mjs`. A test compares the two. | The font files hold only the characters the pages use. | `tests/` |
| `npm run build` makes the display font files from the built pages. Every display character must be covered. | A missing character falls back to a device font and the title changes face in the middle. | `integrations/display-fonts.mjs`, `docs/design/type/` |
| TW Mandarin text inside a ja or en page keeps the TW display face. | Han characters differ between the faces. | `--zh-face`, `lang="zh-Hant"` |

## 4. The globe (the seat)

The small globe stands for a seat at the table.

| Rule | Why | Where |
|---|---|---|
| A globe is a seat, and a seat is for a person. A country or an organisation never gets a globe. A separator line never has a globe; the globes stand on the rows of people under it. | The table has people at it. A globe on a country's line would say the country is a person. | `--seat` |
| The globe has two uses. (1) Seat: in a block about people the globe marks a person (座上賓, 出訪交流, roster cards, the table pictures). (2) Small marker: the active item of a submenu, a list bullet, an entry of 大事紀. It is never an ornament before a heading. | A mark that is everywhere marks nothing. | `.guest-seat`, `--seat` |
| Flat shading: a base tone, a hard-edged shade, a small hard-edged highlight. | The other drawings on the site are flat. | `--seat`, `#ht-sphere`, `#rt-pewter` |
| Two sets of tones: `--sv-pewter-*` for light grounds, `--sv-pewter-dark-*` for dark grounds. A dark container swaps the sets, so you never pick one by hand. | The base tone must be 3:1 on its ground. | `.home-guests, .site-footer, .band-head` in `base.css` |
| A new dark container must be added to that rule. | Else its seats keep the tones for light grounds. | same rule |
| No ring in a colour, no shadow. Where a seat sits on a line that passes it (大事紀), the line stops a few pixels before the seat, so the ground shows in the gap. | A ring in a flat colour never matches the ground with its grain. | `border-image` on `.tl-entry` |

![Guest rows: a seat before each person; the group's title has a line and no seat](guide/guest-rows.webp)

![Seats on a dark ground take the light tones](guide/seat-dark-ground.webp)

Where the globe is used today:

| Place | Role |
|---|---|
| Submenu in the light strip (tab strips) | active item |
| 大事紀 entries | marker on a line |
| 座上賓 and 出訪交流 rows, roster cards | a seat: one person |
| Lists in 關於本會, the values row of the hero | bullet |
| The table pictures | a seat |

Two kinds of group line. Neither has a globe:

| Kind | Look | When | Example |
|---|---|---|---|
| Column head | A 2 px line in `--table` above a large name. The line starts at the column's left edge and ends before the next column. | The group is the subject. There are few groups, and each is a column. | 國際夥伴交流 (`.ally-col`) |
| List group title | A small title with a 1 px line under it. | The group only sorts a list of rows. | 座上賓 (`.guest-group-title`) |

## 5. Shadows

**A shadow means "this is above other content". Nothing else has a shadow.**
The page is flat paper. A shadow that only decorates makes it harder to see
what really lies above the page.

| Element | Shadow | In its place | Where |
|---|---|---|---|
| Things that float over the page: the open phone menu, a panel that opens over the page | Yes: the one token `--shadow-float` | | `.site-menu > nav` |
| The row of years on 大事紀 while it is stuck to the window's top | Yes: a short fade under it, the full width of the window (`--float-edge`). At rest it has none. | | `.tl-years[data-stuck]` |
| The round-table picture: the floor shadow under the table, the shadow under each seat, the number badges, the roster's table | Yes: part of the drawing. The picture shows objects on a floor; without shadows they would float. | | `.ht-floor`, `.ht-seat-shadow`, `.ht-num`, `.rt-ring` |
| The header | No: it scrolls away with the page, so it is not above other content. | a 1 px line as its lower edge | `.site-header` |
| Photographs and thumbnails | No | a 1 px line inside the picture (`--photo-edge`), so a pale sky does not run into the paper; sizes do not change | the `outline` rule after `.hero-image img` |
| Publication covers | No | a 1 px line in `--rule`; on hover the line takes `--accent` | `.pub-cover` |
| Cards and sheets | No | the sheet colour (`--sheet`) and a 1 px line in `--rule`; a card with a head keeps its 3 px top line in `--table` | `.event-guests`, `.cta-link`, `.about-facts` |
| Buttons and pills | No | a flat fill or an outline. Hover is a colour and an underline. Nothing lifts or moves. | `.button`, `.home-links a` |
| Bullets, marks in menus and lists, column heads, the logo plate, the banner | No | | section 4 |

Not shadows, and allowed:

- A line or a ring drawn with `box-shadow` and no blur (the lines at the top
  of 座上賓 and the footer, the ring around an opened roster card).
- The focus ring (`:focus-visible`, an outline).

`tests/shadows.test.ts` holds the list. Every `box-shadow` and `drop-shadow`
in `src/` must be in it with its exact value, so a new shadow cannot come
in by copy and paste. To add one, first decide which row of the table it
belongs to.

A globe in the table picture has the same flat shading as a globe in the
interface. Only the shadow differs.

## 6. The table picture

| Rule | Why | Where |
|---|---|---|
| One component draws the table with the six points. Use it; do not copy it. | The home hero and 保守價值 must show the same picture. | `ValueTable.astro` (uses `HomeTable.astro`) |
| The dotted ring and the seats lie on the floor plane, at the level of the table's bottom. All seats have the same size. | One projection. Seats that grow towards the front would live in another space than the table. | `HomeTable.astro`, `HOME_SEATS` in `src/lib/round-table.ts` |
| One light for the whole picture. It stands high at the upper left, so every shadow falls to the right and a little towards the viewer: `h × 0.9` to the right and `h × 0.6` down for a point `h` above the floor. The table's shadow, the seats' shadows and the number badges' shadows come from these numbers. The highlight of each seat is at its upper left, and the right end of the table's wall is the dark one. | Objects under two lights look as if they were in two spaces. | `HOME_LIGHT` in `src/lib/round-table.ts` |
| A seat's shadow is a flat ellipse in the projection of the ring (`RY / RX`), small and close to the seat. The table's shadow is drawn the same way: its bottom ellipse, moved by the light. Both have one tone (`--table-edge`), one strength (.24) and an edge as soft as the object is high. | The table and the seats stand on one floor under one light. | `.ht-seat-shadow`, `.ht-floor` |
| Six seats, one for each of the six points. | The picture and the text say the same thing. | `VALUE_POINTS` in `src/lib/value-points.ts` |
| The roster table has one seat for each member. | Same idea, other count. | `RoundTable.astro` |
| The map of Taiwan shows 台灣 and 澎湖, and 綠島 and 蘭嶼 when the size allows. No other island. | | `src/lib/globe.ts` |
| The home hero shows no member names and no counts. | | `index.astro` |

It appears on the home hero and on the 保守價值 page (the first tab of that section).

## 7. Navigation

Three levels, three active marks:

| Level | Where | Active mark | Code |
|---|---|---|---|
| 1 | Main menu | a 3 px bar in `--accent` inside the header, 8 px above its bottom edge, as wide as the text. The header's ground is under it on every page, so it never touches the light strip or the head band. Phone: the bar at the row's left side. | `.site-nav`, `.site-menu` |
| 2 | Submenu in the light strip: the pages of a section (關於本會, 保守價值). Years never stand here. | the globe before the text, accent colour | `TabStrip.astro` |
| 3 | Row of years under the head band, on every page that has years: 大事紀, 保守觀點 (a year is a section of the page), 十分鐘知天下, 國內活動 (a year is a page; the newest year is the section's first page). On 國際交流 the same row holds countries in place of years: 「全部」 first (the section's first page, which shows all events), then each country, the one with the most events first; a country is a page. Every item is a year, a country, 「全部」, or the group 更早 of 保守觀點; no item is called "recent". After each label stands the number of its items, small, in the lighter ink; a screen reader hears a phrase ("5 events"). | weight 600 and a 2 px segment in `--accent` on the row's hairline, as wide as the item. The count keeps its normal weight. The row has this one line only. | `YearRow.astro` (`.tl-years`), `src/lib/year-row.ts` |

![The three levels on 大事紀](guide/navigation-levels.webp)

| Rule | Why | Where |
|---|---|---|
| An active mark is never colour alone. It also has a weight, a bar, a globe or an underline. | Some readers do not see the colour difference. | |
| The active item has `aria-current`. | Screen readers. | |
| The light strip under the header shows the section's submenu on a page that is an item of that submenu. On a deeper page it shows the breadcrumb. Never both. A section with no submenu (國內活動, 國際交流) has no strip on its list pages: the band follows the header. | One line that says where you are. | slot `subnav` in `BaseLayout.astro`, `Breadcrumb.astro` |
| The teal head band holds the page title and at most one line of content (a count, a range of years, links to groups). | The band is a title, not a toolbar. | `.band-head`, `.band-line` |
| The site works with no script. A script may only add comfort (close the phone menu with Escape, mark the year in view). | | `SiteHeader.astro`, `AboutTimeline.astro` |

## 8. Headings

| Rule | Why | Where |
|---|---|---|
| A section heading opens with the short rule above it. No globe, no icon. | The globe is a marker (section 4). | `.block-title::before` |
| One `h1` on a page. On the home page it is the banner. | | `as` prop of `Hero.astro`, `EventCard.astro` |

## 9. Page patterns

| Pattern | Rule | Where |
|---|---|---|
| Head band | Every page but the home page, an event and an article opens with the same band: the page's `h1` in one size (`clamp(30px, 3.4vw, 42px)`), and at most one line of content at the right (a count, a short sentence, the links to the groups). The tabs of a section, a year page and a day page all have this band. An event and an article have their title on the page's ground. | `PageBand.astro`, `.band-head`, `tests/page-band.test.ts` |
| Lead photograph | A photograph fills its place and is cut to it only when its file is at least as wide as the place and is a landscape picture (width ≥ 1.2 × height). Any other file is shown whole and never larger than the file. Places: the cover of an event page (1104 px), the lead of a list (616 px). | `leadForm()` in `src/lib/events.ts`, `.is-framed` |
| First page of 國內活動 | It is the page of the newest year that has events (from the data, not from the clock), and shows all of that year's events. That year has no other page; its item in the row of years links to the first page. The band shows only the section's name on every page of the section; the first page also has the count of all events. Every page has its year in the row of years, in the page title, and as hidden text in the `h1`. Under the row the first event has no rule above it. | `eventYearRow()` in `src/lib/events.ts`, `.listing-page` |
| 國際交流 by country | The first page shows all events of the section, newest first. Each country has a page with its events; an event with two countries is on both. The section has no year pages. The band shows the section's name and, on every page, the range of years and the count of all events. A country page has the country in the row, in the page title, and as hidden text in the `h1`. An event's countries are `countries` in its `event.yaml`. | `international/[...country].astro`, `src/lib/countries.ts` |
| Home hero | Reading order: slogan, the four values, the name (banner), the mission line. Then the table. Then two buttons: 保守價值 (primary, dark) and 關於本會 (secondary), with the main menu's labels. Text column to table about 1:3. | `index.astro`, `.home-intro` |
| Lead entry and compact rows | A list starts with one large entry (photograph beside the text, top aligned) and goes on with compact rows. Used for 最新活動, each year of 大事紀, and 會刊. | `Hero.astro` + `EventCard.astro`, `AboutTimeline.astro`, `Publications.astro` |
| Event date and meta | One form everywhere: the large date (`05.02` and the year), then the photo count, the guests line, the coverage link. Use the shared parts; do not format a date in a page. | `EventDate.astro`, `EventMeta.astro`, `EventNotes.astro`, `photosLabel()` |
| Long list in groups by year | The head band has the title and one line (the count). The row of years stands under it (level 3). Each year is one section: the year at the left, its items at the right. A group folds only when it has more than 12 items: it then shows its newest 12, and one control opens the rest of the group. 保守觀點 folds (308 items, up to 180 in a group). 大事紀 does not fold (45 entries, at most 8 in a year): every entry is on the page, and the row of years jumps to a year. Items with no date go to one last group (更早). | `AboutTimeline.astro`, `OpinionArchive.astro`, `src/lib/opinion-groups.ts` |
| Area globes | The four world areas of 十分鐘知天下 (印太, 歐俄, 美洲, 亞非) each have a globe, made from the organisation's own pictures on the old site (`IndoAsia.png`, `EuroRussia.png`, `America.jpg`, `AsiaAfrica.jpg`): the globe alone, with the land in the hue of the band teal (`--table`). It stands at the head of the area's group, before the name, with empty alt text. It is a picture, flat on the page: no shadow. Do not use it as a marker for other things; the marker is the seat (section 4). | `AreaGlobe.astro`, `src/images/areas/`, `scripts/make-area-globes.mjs` |
| 十分鐘知天下 | Index: head band (name, the page's sentence in short, the number of days), the row of years, the newest day with a few items of each area, then the dates of the year by month. Year page: band with the year, row of years, the dates by month. Day page: breadcrumb, the date, all items by area. | `DailyNewsArchive.astro`, `DayAreas.astro`, `DailyNewsDay.astro` |
| Newest items of a list | A short list on another page (the home page, the end of 保守價值) has a heading, a few of the newest rows in the list's own row look, and one "more" link. 保守價值 ends with three rows of 保守觀點 and three days of 十分鐘知天下 (the same block as on the home page), then 左右大測驗 as one short item: its name, one sentence of its page, its link. No new text. | `LatestReads.astro`, `ValuesClosing.astro` |
| "More" link | A link under a heading never repeats the heading. Its visible text is one word: 「更多」, 「もっと見る」, "More". The name of what it opens follows as hidden text (`sr-only`), so each such link on a page has its own name for a screen reader. No arrow. A link that names a different page than the heading (國內活動 under 活動) keeps its name. | `MoreLink.astro`, `MORE`, `moreOf()` in `src/lib/home.ts`, `WorkList.astro` |
| Cover cards | A publication shows its first page as the cover. If the first page is almost white, a text cover is drawn in its place. | `Publications.astro`, `plain` in `publication-meta.json`, `npm run publications:covers` |
| Grid | Content is 1104 px wide at most, with the same side gutter on every page. Every block starts at the grid's left edge and its columns end at the right edge; this holds for navigation rows too (no box hangs out to the left). A short text may end before the edge. | `--gutter` |

![The lead event: the same date and meta as the rows](guide/lead-event.webp)

## 10. Content rules that shape the design

| Rule | Where |
|---|---|
| Content comes from the organisation. Do not add facts, do not invent meta data, do not rewrite text. Labels of the interface are the only new words. | `src/content/` |
| A text that exists only in TW Mandarin is shown in TW Mandarin on the ja and en pages, with `lang="zh-Hant"`. An event shows a notice with a link to the TW Mandarin page. A timeline entry shows a small mark (「華語」, "TW"). | `TranslationNotice.astro`, `ORIGINAL_MARK` |
| Say "TW Mandarin" (「台灣華語」) for the language, in pages and in documents. | |
| A translation or a text that still waits for the organisation's check is listed in `docs/open-questions.md`. Nothing on a page calls a text a draft. | `docs/open-questions.md` |

## 11. Phone

| Rule | Why | Where |
|---|---|---|
| No page is wider than the screen at 390 px. | Sideways scrolling hides content. | `npm run test:phone` |
| Under the table picture the six points are a numbered list; the numbers stand on the seats. | Labels around the table do not fit. | `.home-stage.has-cards`, `.ht-num` |
| A long menu stays whole on the screen: every item of a submenu is inside the screen. The row of years keeps one line and scrolls sideways when it does not fit: the active year is in view when the page opens, no year lies over the one before, and a soft edge shows on the side where more years are outside the screen. Links in menus are 44 px high. | Touch. | `scripts/check-phone-width.mjs` |
| The main menu is a `<details>` panel. | It opens with no script. | `.site-menu` |
| The open main menu is above every other part of a page. The site has one stacking order, as tokens: `--z-above`, `--z-sticky`, `--z-panel`, `--z-header`, `--z-skip`. Every `z-index` reads one of them. | A row that sticks to the window's top must not lie over the menu. | `tokens.css`, `tests/stacking.test.ts`, `npm run test:controls` |
| A control can be clicked: nothing lies over it. | A control under another part looks right and does not work. | `scripts/check-controls.mjs` |

## 12. Checklist for a new page

1. Is the page an item of a submenu, or a third-level year page of such an item (a year of 十分鐘知天下)? Then pass the submenu to the slot `subnav`, with that item active. If not (an event, an article, a single day), pass `crumbs`. A list page of an event section passes neither: it has no submenu, and its years are the row under the band.
2. Head band: use `PageBand.astro`. Title and at most one content line.
3. Headings use `.block-title` (or another class of the display list). No globe before a heading.
4. Colours are tokens. Do not write a colour in a component.
5. New display text: add its class to both lists (section 3).
6. A dark container: add it to the rule that swaps the seat's tones (section 4).
7. Events: use the shared date and meta parts (section 9).
8. Three locales: zh-tw, ja, en. Text that is not translated keeps `lang="zh-Hant"`.
9. Look at 1440, 1100 and 390 px.

Commands to run before a commit:

```sh
npm run build        # also makes the display font files
npm test
npm run test:tz      # the same tests in two time zones
npm run coverage
npm run test:phone   # needs the build
```
