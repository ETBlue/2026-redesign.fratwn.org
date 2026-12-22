# Design concepts

Static design concepts for the site. Each folder under `docs/concepts/` is one
concept: plain HTML, CSS and a little JavaScript, with no build step. The spec is
`docs/superpowers/specs/2026-12-18-design-concepts.md`.

## Result (2026-12-22)

福和會 looked at the five directions and chose 圓桌, with parts of 橋樑.
The NPO's logo is a registered mark, so it stays as it is. The logo proposals
in these folders are kept only as a record of the study.

| Direction | Where it is |
|---|---|
| 圓桌 (The Round Table) | The real site, on the branch `design/roundtable`. It is the base for the new site. |
| 黑潮 (Kuroshio) | `docs/concepts/kuroshio/` |
| 光譜 (The Spectrum) | `docs/concepts/spectrum/` |
| 橋樑 (The Bridge) | `docs/concepts/bridge/`. Its TW / US / JP alliance section moves into 圓桌. |
| 頭版 (The Front Page) | `docs/concepts/opinion/`. The folder keeps its first name, 觀點. |

The other folders stay as a record. They are not maintained.

The document shown to 福和會 is `docs/design/2026-12-20-福和會網站設計發想.pdf`
(29 pages, TW Mandarin).

The review notes of each round and the list of questions for the NPO are
working papers. They are not part of this record.

Run every command from the repo root.

| Command | What it does |
|---|---|
| `node --experimental-strip-types docs/concepts/tools/data.mjs` | Writes `docs/concepts/data/shared.json`: all the real content the concepts use. |
| `node docs/concepts/tools/images.mjs <concept> <width> <file> …` | Copies photos from `src/images/` into `docs/concepts/<concept>/images/` as WebP at that width. It never enlarges a photo. |
| `node docs/concepts/tools/shoot.mjs <concept>` | Takes screenshots of every page at 1440 and 390 px, plus the first screen at 1440 px, into `docs/concepts/<concept>/shots/` (git-ignored). Needs Google Chrome. |
| `node docs/concepts/tools/check.mjs <concept>` | Checks image hosts, `lang`, `<h1>`, `<title>`, `alt`, local links, and the home page weight (under 1.5 MB). Exits 1 on any problem. |

To preview in a browser, run `node docs/concepts/tools/serve.mjs` and open
http://127.0.0.1:4410/.
