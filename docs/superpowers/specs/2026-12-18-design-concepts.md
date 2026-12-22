# Three design concepts for fratwn.org — spec

**Date:** 2026-12-18
**Status:** done. 福和會 chose 圓桌 with parts of 橋樑 on 2026-12-22.

> **Note, 2026-12-19: new names.** The options were renamed so they are
> easier to remember: v1 → **圓桌** (The Round Table), v2 → **黑潮**, 橋 → **橋樑**
> (The Bridge). 光譜 and 觀點 keep their names. 圓桌 has a new concept: 福和會 as
> people who sit down together at a round table, with guests from Taiwan and abroad.
> The old names below are kept as history. Folder and file names do not change.
>
> **Note, 2026-12-20:** 觀點 was renamed to **頭版** (The Front Page). The folder `docs/concepts/opinion/` and its file names do not change.
>
> **Note, 2026-12-22:** the folder `concepts/` moved to `docs/concepts/`. The paths in this file use the new place.

## 1. Goal

Make three new design concepts for the 福和會 website. Each concept has its own
idea and aims at a different main audience. Together with design-v2 (by another
agent), the NPO gets four options to compare. They pick 1–2 of them, and only
those get built on the real Astro site later.

The brief is the same as design-v2's: redesign the site and its structure, aim for
the level of sites that win Awwwards, Webby or FWA awards, and review and improve
the work until it scores 8/10 or more.

## 2. What we learned from v1 and v2

| | v1 (this repo) | v2 (`design-v2/`) |
|---|---|---|
| Idea | None. A faithful, readable archive. | 黑潮 (the Kuroshio current), an ocean chart |
| Strength | All content, three languages, 780 tests | One idea runs through every page |
| Weakness | Does not say why 福和會 matters. People forget it. | The idea came from outside 福和會. Partial content. EN/JA are one page each. |

**Rule for the new concepts:** each idea must come from 福和會's own words or its
own content. It must not come from outside.

## 3. The three concepts

| Concept | Main audience | Idea | Comes from |
|---|---|---|---|
| **光譜** The Spectrum | Taiwanese public | Conservatism is the missing piece in Taiwan's 藍/綠 politics | The quiz page `src/content/pages/left-or-right/` |
| **橋** The Bridge | International partners | Three languages side by side, and links grouped by country | The slogan's 「台灣與全球保守價值的聯繫橋樑」 |
| **觀點** The Opinion Page | Media and policy people | 福和會's own weekly column in a national paper, with a named main writer | 福和觀點 (`src/content/opinions/`), with authors read from 自由時報 |

Each concept still serves every audience. Only the first priority changes.

### 3.1 光譜 — The Spectrum

- **Idea.** Taiwan's politics only has 藍 and 綠. It has no clear left and right.
  The quiz page already says so: 「台灣長年來政治只分藍綠，不像歐美主要國家分左右」.
  福和會 fills the missing piece.
- **Home page order.**
  1. A spectrum with one visible gap. The headline is the slogan
     保守價值並非守舊, with the wording unchanged.
  2. What conservative means in Taiwan, in plain words, from the six value
     points in `src/lib/value-points.ts`.
  3. A short version of the left/right quiz. The reader sees where they stand.
  4. What 福和會 does to fill the gap: forums, civil defense, international
     links, 十分鐘知天下, 福和觀點.
  5. The next event, then join and donate.
- **Look.** Clean and confident, not nostalgic. A band of color with one missing
  piece is the main graphic. It comes back across the site as a small detail.
- **Logo idea.** The mark drawn as the missing piece: one shape that fits a gap.
- **Tone rule.** Say what is missing. Do not say who is wrong. Never attack 藍
  or 綠 by name.

### 3.2 橋 — The Bridge

- **Idea.** The slogan's 聯繫橋樑, taken literally. TW Mandarin, Japanese and
  English appear side by side as a visual feature. They are not hidden behind a
  language switch.
- **Home page order.** The mission in three languages → partners and exchanges
  grouped by country (Japan, USA, …) → a timeline of delegations and joint
  events (CPAC, JCPAC, visits to Japan) → leadership → contact for partners.
- **Look.** Formal and diplomatic, like a serious policy journal. Ivory,
  navy-black and one brass accent. Serif type in all three scripts. Lots of
  white space.
- **Logo idea.** A wordmark in which one line arches from 福和 to FRA.

### 3.3 觀點 — The Opinion Page

- **Idea.** 福和會 is a regular voice in Taiwan's public debate, every week in a
  national paper. Of 307 TW Mandarin 福和觀點 links, 271 go to 自由時報's opinion
  page (talk.ltn.com.tw). There are also 59 Japanese and 57 English pieces.
- **Home page order.** The latest column as the main story → columns grouped by
  topic → the main writer and the guest writers → 十分鐘知天下 as
  the daily briefing → press contact.
- **Who writes it (decided 2026-12-18).** The author data
  (`docs/concepts/data/opinion-authors.json`) shows 林逸民 wrote 317 of the 325
  pieces whose author was found, about one a week since 2021. 8 other writers
  have 1 piece each. So this concept presents 福和觀點 as **the NPO's column**,
  organized by topic and year, with a byline on every piece. 林逸民 is shown as
  the column's main writer and the NPO's spokesperson, with his roles as the
  bylines state them. The guest writers are listed too. The NPO stays first;
  it is not a personal site.
- **Look.** A newspaper opinion page. Strong headline type, a strict grid, black
  and white with one signal color.
- **Logo idea.** A newspaper-style masthead, plus a small mark that still reads
  at 16 px (favicon size).

## 4. Pages per concept

Every concept builds the same 4 shared pages, so the NPO compares like with like.
Each one also builds 1 page that shows its own idea best.

| Page | Content | Why |
|---|---|---|
| Home (TW Mandarin) | Per concept | The first impression |
| Event | `20250426` 福和會2025民防聯合演訓: 34 photos, in all three languages | Tests photos and galleries |
| 十分鐘知天下 day | `2026-01-10` (`src/content/daily-news/days/2026/20260110.yaml`) | The densest page: many short items and links |
| Home in another language | 光譜 → English, 橋 → Japanese, 觀點 → English | Tests type in a second script |
| Signature page | 光譜 → the full quiz; 橋 → the Japan partner page; 觀點 → the main writer's page | Shows the idea in depth |

That makes 5 pages per concept and 15 in total. Every page must work at 1440 px
and at 390 px wide.

## 5. Content and data rules

- **Real content only.** Text comes from `src/content/`, `src/lib/slogan.ts` and
  `src/lib/value-points.ts`. New copy (introductions, headings, button labels)
  is allowed, but it must use concrete facts: dates, names, numbers.
- **The slogan wording does not change** in any concept: 保守價值並非守舊,
  穩健・務實・傳承・發展, 台灣與全球保守價值的聯繫橋樑, and the 福和會 name line.
- **Copy rules,** in place of the Codex humanizer that we do not have:
  - Avoid empty phrases such as 致力於, 至關重要, 彰顯, 不僅…更…, and lists of
    three made up only for rhythm.
  - Write about 福和會 as 本會 or 福和會, in plain statements.
  - A separate review pass checks the copy against these rules.
- **Photos** are copied from `src/images/` and resized into each concept's own
  folder (WebP). No page may load images from www.fratwn.org or through wsrv.nl.
- **Fonts** must have an open license (for example from Google Fonts). They must
  cover TW Mandarin, and Japanese where the page needs it.
- **No invented facts.** If a concept needs data that we do not have (for example
  the next event's date), it shows an example and marks it `示意` (sample) on the
  page.

### 5.1 Opinion authors

The 觀點 concept needs the author of each 福和觀點 piece. The site does not store
it. The 自由時報 pages do. Article 1765284, for example, has:

- author: the first line, `◎林逸民`
- role: `（作者是總統府國策顧問、福和會榮譽理事長、台灣聯合國協進會理事長）`
- date: `2026/08/04 05:30`

A script `scripts/fetch-opinion-authors.mjs` reads each link in the three
opinion files and writes `docs/concepts/data/opinion-authors.json`, with one record
per link: `href`, `author`, `role`, `date`, `status`.

- It keeps only these fields. It does not copy article text.
- It sends at most one request every 2 seconds and sets a plain User-Agent.
- It has a rule for talk.ltn.com.tw first. Other outlets get their own rule
  only if they appear more than 5 times. Any other page gets
  `status: "manual"` so a person can check it. The script never guesses.
- It can be run again. It skips links it has already read.

The data may later go into v1's opinion schema. That is not part of this work.

## 6. Quality loop

1. A builder subagent makes the concept.
2. Headless Chrome (already installed at `/Applications/Google Chrome.app`)
   takes screenshots of every page at 1440 px and 390 px.
3. A **different** subagent reviews it. The reviewer gets only the screenshots,
   the page files and the brief. It does not get the builder's notes. It scores:
   - Awwwards criteria: design 40%, usability 30%, creativity 20%, content 10%.
   - Accessibility: WCAG AA contrast, keyboard use, visible focus,
     `prefers-reduced-motion`, a correct `lang` on every block of text.
   - Performance: home page under 1.5 MB, with no layout shift from fonts or
     images.
4. The builder fixes the problems the review found. Steps 2–4 repeat until the
   score is 8.0 or more, for at most 4 rounds.
5. If a concept is still under 8.0 after 4 rounds, we report that honestly, with
   the last score and the problems still open.

These scores are a self-check by AI. They are not a jury result, and nobody may
present them to the NPO as one.

## 7. Files

```
docs/concepts/
├── index.html              # comparison page: v1, v2 and the 3 concepts
├── data/opinion-authors.json
├── spectrum/               # 光譜
│   ├── index.html  event.html  day.html  en.html  quiz.html
│   ├── assets/  images/
│   └── REVIEW.md           # scores per round and the problems fixed
├── bridge/                 # 橋: index, event, day, ja, japan
├── opinion/                # 觀點: index, event, day, en, writer
└── kuroshio/               # v2 copy, adapted (section 8)
```

- Plain HTML, CSS and a little vanilla JavaScript. No build step is required.
  A small script that copies shared parts is allowed.
- Each concept folder stands alone, so it can be hosted on its own later.
- Preview: `npx serve docs/concepts` (or any static server).
- `docs/concepts/index.html` shows each option with screenshots, its audience, its
  idea and a link. A version for the NPO comes later.

## 8. Adapting v2 for a fair comparison

After the three concepts are done, v2 gets the same page set, so the NPO compares
four options on the same content.

- Work on a copy in `docs/concepts/kuroshio/`. `design-v2/` and its own git history
  stay untouched.
- **Change content and pages, not design.** Keep v2's idea, layout, colors,
  fonts, motion and the wording of its existing copy. Do not "improve" its look:
  that would make the comparison unfair, and it is another developer's work.
- Add the event page (`20250426`) and the day page (`2026-01-10`), built from
  v2's own components and styles.
- Its home and EN/JA pages use the same real data as the concepts.
- Replace every wsrv.nl / www.fratwn.org image link with a local copy.
- Its signature page is its existing `work.html` (行動, sorted by type).
- The same reviewer scores it once. There are no improvement rounds.
- The comparison page marks which v2 pages were added by us.

## 9. Not in this work

- Building any concept into the Astro site (that is phase C, after the NPO picks).
- The new 十分鐘知天下 update workflow.
- Hosting v2 or the concepts on GitHub Pages.
- A final logo. The concepts show logo ideas only.

## 10. Risks and open questions

- **"The missing piece" is our wording.** "The missing piece in Taiwan's
  political spectrum" is not a quote from the NPO. 光譜 uses it as the design idea
  and in supporting text, not as a new slogan.
- **Political tone.** 光譜 makes a political claim. The NPO must review its tone.
- **Logo ideas** may be a big step for the NPO. Each concept also works with the
  current logo.
- **Third-party pages.** The author fetch depends on 自由時報's page format. If the
  format changes, the script marks pages `manual` instead of failing silently.
- **The NPO may like parts of several concepts.** The comparison page asks about
  look, structure and content separately, so mixed answers are still useful.
