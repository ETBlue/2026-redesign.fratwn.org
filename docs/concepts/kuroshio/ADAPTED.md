# 黑潮 (Kuroshio): what we adapted

This folder is a copy of `design-v2/`. Another designer made 黑潮. We changed
its content and pages so it can be compared with the other concepts. We did
not change its design: layout, colors, fonts, motion and the wording of its
copy stay as they were. `design-v2/` itself is untouched.

Build: `src/pages/*.html` plus `build.py` make the root pages. `build.py`
needs Python 3.12 or newer, for example `uv run --python 3.12 --no-project python build.py`.

## Pages we added

| Page | Content | Built from |
|---|---|---|
| `event.html` | 福和會 2025 民防聯合演訓 (`20250426`): TW Mandarin text beside a fact box, all 34 photos with alt text (each opens a 1600 px WebP), 16 media links, the Japanese and English texts, and 4 English coverage links | `page-head`, `feature`, `views` + `daily` (fact box beside the text, as on `views.html`), `prose`, `recent` (photo grid), `docs` (link list), `stance` (two columns), `col-list` |
| `day.html` | 十分鐘知天下 2026-01-10: all 30 items in 4 areas (印太 6, 歐俄 8, 美洲 11, 亞非 5), each with its source link and region; 焦點 items carry 黑潮's buoy-yellow dot (the `when` / `dot` mark 黑潮 uses for "now") | `page-head`, `views` + `daily` box, `col-list` |

- New copy on these pages uses only facts from `docs/concepts/data/shared.json`.
- 黑潮 has no photo viewer. So each photo is a plain link to its 1600 px WebP file.
- The 4 English coverage links come from `legacy/DomesticEN.html`. `shared.json` has only their titles.
- Alt text was written by looking at each photo. It names only text that can be read in the photo (for example the projected 致詞 slides).
- `event.html` uses the 行動 nav item, `day.html` the 觀點 nav item.

## Links to the new pages

| Where | Change |
|---|---|
| `work.html` (list) | The 2025.04.26 福和會 2025 民防聯合演訓 row links to `event.html` (`url` in `data.js`, one line in `site.js`) |
| `index.html` 十分鐘知天下 (2 places) | Link to `day.html`, label 「閱讀 2026.01.10 集錦」 (was 「閱讀今日集錦」 to the live site) |
| `views.html` 十分鐘知天下 box | Same as above |
| `en.html`, `ja.html` daily digest | Link to `day.html`: "Read the 10 Jan 2026 issue" and 「2026年1月10日号を読む」 (were "Read today's issue" and 「今日の号を読む」 to the live site) |

The navigation was not changed.

## Local images

| Image | Now |
|---|---|
| Logo `FRAlogo.png` (header and favicon, in `build.py`) | `images/FRAlogo-96.webp` |
| `2026041113_05` on the home page (400, 640, 960 px) | `images/2026041113_05-*.webp` |
| `data.js` photos with a local file: `20260117_01`, `20260205_01`, `20260411_01`, `2026041113_05`, `20260418_01`, `20260502_01` | `images/<name>-480.webp` |

### Still remote

These photos are not in `src/images/`. They are from 2026-08 to 2026-10, newer than
our content snapshot, so we have no local copy. We kept them so that 黑潮's real,
newer content stays as it was. They still load from the live site through the
image proxy:

| Photo | Used in |
|---|---|
| `2026080809_02` | home feature, `en.html`, `ja.html`, `work.html` (through `data.js`) |
| `2026101718_06` | home recent list, `work.html` (through `data.js`) |
| `20260912_01` | home recent list, `work.html` (through `data.js`) |
| `2026080809_01` | the `og:image` meta tag on all 10 pages (direct from the live site) |

To make them local, add the files to `src/images/` and run `images.mjs`.

## Facts changed on home, EN and JA

- `en.html`: the daily digest is "in Taiwanese Mandarin" (was "in Chinese").
- `ja.html`: the daily digest is 「台湾華語」 (was 「中国語」).
- Footer of the EN and JA pages (`build.py`): "Full site (Taiwanese Mandarin)" and 「台湾華語版サイト」 (were "Chinese" and 「中国語版サイト」).

All other facts on these pages match `shared.json` or the site source:
founding date, the six stance points, the 600,000 masks to Japan, CPAC and
J-CPAC, the 2026 民防聯合演訓, the address, phone and bank account.

## What we did not change

- The design: CSS, fonts, the Kuroshio canvas, motion, and the existing copy.
- 黑潮's newer content (2026-08 to 2026-10 events and 福和觀點 columns). It comes from the live site and is newer than our snapshot. It is real, so we kept it.
- 黑潮's event list follows the 大事紀 timeline. It does not include 15 smaller events that are in our snapshot (visits, dinners, the 2025-12-11 七週年年會). We did not add them.
- `support.html` has no `<h1>`. This is from 黑潮.

## Known `check.mjs` results

`node docs/concepts/tools/check.mjs kuroshio` still reports problems. None of them come from a broken link or missing alt text that we added:

- Remote image links listed above, and the same words in a comment in `data.js` and in `docs/IA.md`.
- `src/pages/*.html` are source parts, not pages. So the check reports no `lang` and no `<title>` for them. It also reports their `images/…` paths as missing, because the paths are correct only from the built root pages.
- `support.html` has no `<h1>`, as noted above.

Home page weight: 342 KB.

## Remote photos made local (after the second score)

The 4 photos that were "still remote" (`2026080809_01`, `2026080809_02`,
`20260912_01`, `2026101718_06`) were downloaded from www.fratwn.org on
2026-12-18, while the old site was still online, and converted to local WebP
files at the widths the pages use. All `wsrv.nl` image links and the remote
`og:image` now point to `images/`. The remote fallback in
`assets/js/data.js` was replaced by the local path. This was
done after 黑潮's second score, so the score does not include it.

## New logo and language switcher (for the NPO comparison)

For the comparison, this option was shown with its own mark. The mark is a
study only: the NPO's logo is registered and stays as it is.

- **What it is:** a round dark-sea disc (`--ink`). Three current lines run up
  from the south and turn north-east, like the Kuroshio line in 黑潮's hero map.
  They get thinner and lighter, as the hero's current does. A buoy-yellow dot
  with a thin ring marks Taipei, the same sign the hero map uses for 福和會・台北.
- **Why it fits 黑潮:** it uses only 黑潮's own colours (`--ink`, `--teal-lite`,
  `--buoy`) and 黑潮's own map signs. It has no text inside, so it stays clear at
  34–40 px. The name sits beside it: 福和會 in 黑潮's display font, and
  "FRA Taiwan" in Archivo (was "Formosa Republican Association", which was too
  long for the 390 px header).
- **Files:** inline SVG in the header and footer (from `mark()` in `build.py`,
  so it follows the dark and light header colours), and
  `assets/fra-mark.svg` as the favicon. The brand link has
  `aria-label="福和會 FRA Taiwan"`; the SVG itself is `aria-hidden`.
- **Lockup spacing (2026-12-20):** the name was too widely spaced.
  福和會 now has `letter-spacing: .04em` (was `.18em`) with no space after the
  last character. "FRA Taiwan" is half the size of 福和會, with `.02em` tracking
  (was `.14em`) and `font-stretch: 108%` (was `118%`), so both lines have the
  same left edge and the same width. The text block is as tall as the mark and
  centred on it. All sizes are in em of the new `.brand-text` wrapper, so the
  header (24 px), the phone header (20.8 px) and the footer (28.8 px) keep the
  same proportions on zh, en and ja pages.
- **Language switcher:** every page now shows 中文 · English · 日本語 in the
  header, with a buoy dot under the current one. At 960 px and below it stays
  visible beside the menu button (it was only inside the open menu before).
  At 480 px and below, English is shortened to EN. The footer lists all three
  languages and marks the current one; its heading is now 語言 (was 其他語言).
- `build.py` now writes the local `og:image` (`images/2026080809_01-1200.webp`).
  Before, it still had the remote URL, so a rebuild would have undone that fix.
