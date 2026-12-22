# Design concepts — implementation plan

> **Note, 2026-12-22:** the folder `concepts/` moved to `docs/concepts/`. This plan is done
> and is kept as history, so the paths and commands below still show the old place.
> Add `docs/` in front of each `concepts/` path to use them today.

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to carry out this plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build three design concepts (光譜, 橋, 觀點) as static pages on real
content, review each one until it scores 8.0 or more, adapt v2 to the same page
set, and make one comparison page.

**Spec:** `docs/superpowers/specs/2026-12-18-design-concepts.md`. Read it before
any task. Where this plan and the spec disagree, the spec wins. Report the
difference.

**Architecture:** Each concept is a folder of plain HTML, CSS and a little
vanilla JS under `concepts/`. A data step turns the repo's content into one
JSON file that every concept reads while it is being written. The concepts do
not load that file at run time, so each folder stands alone. Small Node tools
take screenshots through headless Chrome over the DevTools protocol, and run
static checks. They need no new dependency.

**Tech stack:** Node 22 (`.nvmrc`), `sharp`, `js-yaml` and `linkedom` (already in
`node_modules`), Google Chrome at `/Applications/Google Chrome.app`.

**Rules for every subagent** (copy them into every brief):

- Write in plain English: short sentences, common words, main point first, no
  idioms. Keep exact file names, numbers and warnings. Write "TW Mandarin", never
  "Chinese", for Taiwan texts.
- Keep command output small. Send long output to a file and print only the exit
  code and a summary line.
- Report back briefly: what was made, the check results, and any problems.
- Never load images from `www.fratwn.org` or `wsrv.nl`. Never invent facts. Mark
  sample data `示意` on the page.

---

## File map

| Path | Made in | What it is |
|---|---|---|
| `concepts/README.md` | Task 1 | How to preview, shoot and check |
| `concepts/tools/serve.mjs` | Task 1 | Tiny static server, used by `shoot.mjs` |
| `concepts/tools/shoot.mjs` | Task 1 | Screenshots of every page at 1440 and 390 px |
| `concepts/tools/check.mjs` | Task 1 | Static checks: weight, image hosts, `lang`, `alt` |
| `concepts/tools/images.mjs` | Task 1 | Copies and resizes photos into a concept |
| `concepts/tools/data.mjs` | Task 1 | Writes `concepts/data/shared.json` |
| `concepts/data/shared.json` | Task 1 | All real content the concepts use |
| `scripts/fetch-opinion-authors.mjs` | Task 2 | Reads author, role and date from opinion links |
| `concepts/data/opinion-authors.json` | Task 2 | The result |
| `concepts/spectrum/` | Task 3 | 光譜 |
| `concepts/bridge/` | Task 4 | 橋 |
| `concepts/opinion/` | Task 5 | 觀點 |
| `concepts/*/DESIGN.md` | Tasks 3–5 | Each concept's design brief |
| `concepts/*/REVIEW.md` | Task 6 | Scores per round, problems found and fixed |
| `concepts/kuroshio/` | Task 7 | v2 copy, adapted |
| `concepts/index.html` | Task 8 | Comparison page |

`concepts/*/shots/` holds screenshots. It is git-ignored (Task 1). Task 8 copies
the few screenshots the comparison page needs into `concepts/compare/`.

## Order and parallel work

```
Task 1 (tools + data) ──┬── Task 3 光譜 ──┐
                        ├── Task 4 橋 ────┼── Task 6 review loop (per concept) ── Task 7 v2 ── Task 8 compare ── Task 9 verify
Task 2 (authors) ───────┴── Task 5 觀點 ──┘
```

Tasks 1 and 2 run in parallel. Tasks 3, 4 and 5 run in parallel. Task 5 needs
Task 2's output. Task 6 runs once per concept, as soon as that concept is built.

---

### Task 1: Tools and shared data

**Files:** create everything under `concepts/tools/`, `concepts/data/shared.json`,
`concepts/README.md`; change `.gitignore`.

- [ ] **Step 1: Ignore screenshots.** Add one line to `.gitignore`:

```
concepts/*/shots/
```

- [ ] **Step 2: Write `concepts/tools/serve.mjs`.** It serves `concepts/` on a
  port and exports a start function, so `shoot.mjs` can use it.

```js
// concepts/tools/serve.mjs
// A tiny static server for concepts/. Used by shoot.mjs; also runnable alone:
//   node concepts/tools/serve.mjs   → http://127.0.0.1:4410/
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

export function startServer(port = 4410) {
  const server = createServer(async (req, res) => {
    try {
      let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (path.includes('..')) throw new Error('bad path');
      let file = join(ROOT, path);
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404); res.end('not found');
    }
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startServer();
  console.log('http://127.0.0.1:4410/');
}
```

- [ ] **Step 3: Write `concepts/tools/shoot.mjs`.** Usage:
  `node concepts/tools/shoot.mjs <concept>` (for example `spectrum`). For every
  `*.html` in `concepts/<concept>/` it writes, into `concepts/<concept>/shots/`:
  - `<page>-1440.png` and `<page>-390.png`: the full page, with
    `prefers-reduced-motion: reduce`. This also proves that no content is hidden
    behind a scroll animation.
  - `<page>-1440-fold.png`: the first screen only (1440 × 900), with normal
    motion, after 2.5 seconds.

```js
// concepts/tools/shoot.mjs
import { spawn } from 'node:child_process';
import { mkdir, readdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const concept = process.argv[2];
if (!concept) { console.error('usage: node concepts/tools/shoot.mjs <concept>'); process.exit(2); }
const dir = fileURLToPath(new URL(`../${concept}/`, import.meta.url));
const out = join(dir, 'shots');
await mkdir(out, { recursive: true });
const pages = (await readdir(dir)).filter((f) => f.endsWith('.html'));

const server = await startServer(4410);
const profile = await mkdtemp(join(tmpdir(), 'shoot-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333',
  `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try {
    const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
    wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch { /* Chrome not up yet */ }
}
if (!wsUrl) { chrome.kill(); server.close(); throw new Error('Chrome did not start'); }

const ws = new WebSocket(wsUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let id = 0;
const waiting = new Map();
const events = [];
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  else if (msg.method) events.push(msg.method);
});
const send = (method, params = {}) => new Promise((ok, fail) => {
  const n = ++id;
  waiting.set(n, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});
await send('Page.enable');

async function shot(page, width, { full, reduce }) {
  await send('Emulation.setDeviceMetricsOverride',
    { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Emulation.setEmulatedMedia',
    { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
  events.length = 0;
  await send('Page.navigate', { url: `http://127.0.0.1:4410/${concept}/${page}` });
  for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
  await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });
  await sleep(full ? 800 : 2500);
  let height = 900;
  if (full) {
    const m = await send('Page.getLayoutMetrics');
    height = Math.min(Math.ceil(m.cssContentSize.height), 16000);
  }
  const { data } = await send('Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: full, clip: { x: 0, y: 0, width, height, scale: 1 } });
  return Buffer.from(data, 'base64');
}

for (const page of pages) {
  const name = page.replace(/\.html$/, '');
  await writeFile(join(out, `${name}-1440.png`), await shot(page, 1440, { full: true, reduce: true }));
  await writeFile(join(out, `${name}-390.png`), await shot(page, 390, { full: true, reduce: true }));
  await writeFile(join(out, `${name}-1440-fold.png`), await shot(page, 1440, { full: false, reduce: false }));
}
ws.close(); chrome.kill(); server.close();
await rm(profile, { recursive: true, force: true });
console.log(`${pages.length} pages, ${pages.length * 3} screenshots in ${out}`);
```

- [ ] **Step 4: Write `concepts/tools/check.mjs`.** Usage:
  `node concepts/tools/check.mjs <concept>`. It prints one line per problem and
  exits 1 if there is any problem. Checks:
  1. No file in the folder contains `wsrv.nl` or `fratwn.org/images`.
  2. Every page has `<html lang="…">`, one `<h1>`, and a `<title>`.
  3. Every `<img>` has an `alt` attribute (it may be empty for decoration).
  4. Every local `src` and `href` (not `http`, not `#`, not `mailto:`) points at
     a file that exists.
  5. Home page weight (`index.html` plus every local file it references) is
     under 1.5 MB. Print the weight of each page.

  Use `linkedom`'s `parseHTML` to read the pages. Print
  `OK <concept>: <n> pages, home <kb> KB` when there is no problem.

- [ ] **Step 5: Write `concepts/tools/images.mjs`.** Usage:
  `node concepts/tools/images.mjs <concept> <width> <file> [<file> …]`, where each
  file is a name in `src/images/`. It writes
  `concepts/<concept>/images/<name>-<width>.webp` at quality 76, with `sharp`, and
  never enlarges a photo. Concepts call it once per size they need (for example
  640 and 1600).

- [ ] **Step 6: Write `concepts/tools/data.mjs`.** Run it with
  `node --experimental-strip-types concepts/tools/data.mjs`, so it can import
  `src/lib/slogan.ts` and `src/lib/value-points.ts`. It writes
  `concepts/data/shared.json` with these keys:

| Key | Source |
|---|---|
| `slogan` | `SLOGANS` from `src/lib/slogan.ts` (all three locales) |
| `valuePoints` | `VALUE_POINTS` and `VALUE_QUOTE` from `src/lib/value-points.ts` |
| `event` | `src/content/events/20250426/`: `event.yaml`, plus front matter and body of `zh-tw.md`, `ja.md`, `en.md` |
| `events` | every event: directory name, date, `section`, hero image, and the title in each locale that has one, newest first |
| `day` | `src/content/daily-news/days/2026/20260110.yaml` |
| `dailyCount` | the number of entries in `src/content/daily-news/archive.yaml` (expect 2,088) |
| `opinions` | the three files in `src/content/opinions/`, unchanged |
| `quiz` | `src/content/pages/left-or-right/zh-tw.md`: front matter and body |
| `about` | every file in `src/content/pages/about/` and `src/content/people/`, as found |

  Read YAML with `js-yaml`. Split Markdown front matter on the first two `---`
  lines. Do not change any text.

- [ ] **Step 7: Run and check.**

```bash
node --experimental-strip-types concepts/tools/data.mjs && \
node -e "const d=require('./concepts/data/shared.json');console.log(Object.keys(d).join(' '),'|',d.events.length,'events |',d.dailyCount,'days |',d.event.gallery?.length,'photos')"
```

  Expected: all nine keys, `56 events`, `2088 days`, `34 photos`.

- [ ] **Step 8: Test the tools on a throw-away page.** Make
  `concepts/_smoke/index.html` (a page with `lang`, a title, one `h1` and one
  local image made with `images.mjs`). Run `shoot.mjs _smoke` and
  `check.mjs _smoke`. Expected: 3 PNG files and `OK _smoke`. Look at one PNG.
  Then delete `concepts/_smoke/`.

- [ ] **Step 9: Write `concepts/README.md`** with the four commands above and
  one line each on what they do. Then commit:

```bash
git add .gitignore concepts/README.md concepts/tools concepts/data/shared.json
git commit -m "feat(concepts): tools for screenshots and checks, and the shared data"
```

---

### Task 2: Opinion authors

**Files:** create `scripts/fetch-opinion-authors.mjs` and
`concepts/data/opinion-authors.json`.

- [ ] **Step 1: Write the script.** It reads every `href` in
  `src/content/opinions/{zh-tw,ja,en}.yaml` and writes one record per unique link:

```json
{ "href": "https://talk.ltn.com.tw/article/paper/1765284",
  "locales": ["zh-tw"],
  "author": "林逸民",
  "role": "總統府國策顧問、福和會榮譽理事長、台灣聯合國協進會理事長",
  "date": "2026-08-04",
  "status": "ok" }
```

  Rules:
  - **talk.ltn.com.tw** (and other `*.ltn.com.tw`): `author` is the text after
    `◎` at the start of `meta[name=description]`, up to the first character that
    is not a Han character or `·`. `role` is the text inside
    `（作者是…）` or `（作者為…）`. `date` is from `<span class="time">`, as
    `YYYY-MM-DD`. If `author` is not found, `status: "manual"`.
  - Any other host that appears **more than 5 times**: write a rule for it, after
    looking at one real page. Hosts with 5 or fewer links: `status: "manual"`
    without a fetch.
  - A failed request gets `status: "error"` and its HTTP code. Do not retry in a
    loop.
  - At most one request every 2 seconds. User-Agent: `fratwn-concepts/1.0`. Do not
    send any personal data.
  - If the output file exists, keep every record with `status: "ok"` and fetch
    only the others. This makes the script safe to run again.
  - At the end, print counts by `status` and by host.

- [ ] **Step 2: Test on 3 links first.** Add a `--limit 3` option. Run it and
  check that link 1765284 gives `林逸民`, the role above and `2026-08-04`.

- [ ] **Step 3: Run the full fetch in the background.** It takes about 15–20
  minutes. Log to a file in the scratchpad; print only the final counts.

- [ ] **Step 4: Spot-check.** Pick 5 random `ok` records and open each page.
  Confirm author and date. Report the counts and any wrong record.

- [ ] **Step 5: Commit.**

```bash
git add scripts/fetch-opinion-authors.mjs concepts/data/opinion-authors.json
git commit -m "feat(concepts): read 福和觀點 authors, roles and dates from the source pages"
```

---

### Tasks 3, 4, 5: Build one concept

The three tasks have the same steps. Only the concept differs.

| Task | Folder | Spec section | Pages |
|---|---|---|---|
| 3 | `concepts/spectrum/` (光譜) | 3.1 | `index`, `event`, `day`, `en`, `quiz` |
| 4 | `concepts/bridge/` (橋) | 3.2 | `index`, `event`, `day`, `ja`, `japan` |
| 5 | `concepts/opinion/` (觀點) | 3.3 | `index`, `event`, `day`, `en`, `writer` |

Task 5 needs `concepts/data/opinion-authors.json` from Task 2. Its `writer` page
is about the author with the most `ok` records.

Give the builder subagent: the spec, this task, the `frontend-design:frontend-design`
skill, and the rules at the top of this plan. **Do not** give it the other
concepts' files or `design-v2/`. Each concept must be its own idea.

- [ ] **Step 1: Write `DESIGN.md` first** (one page at most):
  - The idea in two sentences, and which 福和會 words or content it comes from.
  - Type: fonts for TW Mandarin, Japanese and Latin, with sizes and weights.
  - Color: every color with its hex value and its use. Contrast of body text
    against its background (must be 4.5:1 or more).
  - Grid and spacing at 1440 px and 390 px.
  - The one signature element (for 光譜: the spectrum with a gap) and how it
    shows up on each of the 5 pages.
  - Motion: what moves, and what happens with `prefers-reduced-motion`.
  - Logo idea, as an inline SVG.

- [ ] **Step 2: Prepare images** with `concepts/tools/images.mjs`. Only the
  photos the pages use. Sizes: 640 and 1600 wide, and 2400 only for one hero.

- [ ] **Step 3: Build the 5 pages.** Content comes from
  `concepts/data/shared.json` (and `opinion-authors.json` for 觀點), copied into
  the HTML. All five pages share one CSS file and one JS file in `assets/`.
  Requirements:
  - Each page works at 390, 768 and 1440 px.
  - Correct `lang` on `<html>` and on every block in another language
    (`zh-Hant`, `ja`, `en`).
  - Keyboard: every link and control can be reached, with a visible focus style.
  - The event page shows all 34 photos, with a way to view them large.
  - The day page shows all items of 2026-01-10, grouped by area, with every
    source link.
  - New copy follows the copy rules in the spec, section 5.
  - The slogan wording is unchanged.

- [ ] **Step 4: Shoot and check.**

```bash
node concepts/tools/check.mjs <folder> && node concepts/tools/shoot.mjs <folder>
```

  Expected: `OK <folder>` and 15 screenshots. Look at every screenshot yourself.
  Fix what is broken (overlaps, cut text, empty areas, wrong fonts) before the
  review.

- [ ] **Step 5: Commit.**

```bash
git add concepts/<folder>
git commit -m "feat(concepts): <名稱> concept, first build"
```

---

### Task 6: Review loop (once per concept)

- [ ] **Step 1: Dispatch a reviewer subagent.** It is not the builder. Give it
  only: the spec, the concept's folder (pages, `DESIGN.md`, `shots/`), and this
  scoring guide. Do not give it the builder's report.
  - Score 1–10 for design (40%), usability (30%), creativity (20%) and content
    (10%), as Awwwards does. Give the weighted total with one decimal.
  - List problems as `must fix` (they lower the score) or `could fix`. Each one
    names the page, the screen width and what is wrong.
  - Check accessibility (contrast, focus, `lang`, reduced motion) and the copy
    rules. A failure on either is always `must fix`.
  - Judge against award-winning sites, not against v1 or the old site.
- [ ] **Step 2: Write the result** to `concepts/<folder>/REVIEW.md`, under
  `## Round <n>`: the four scores, the total, and the problem list.
- [ ] **Step 3: If the total is under 8.0,** send the builder (or a new builder
  with the same brief) the `must fix` list. It fixes the problems, runs Task 3
  Step 4 again and commits with message `fix(concepts): <名稱> review round <n>`.
  Then go back to Step 1 with a **new** reviewer.
- [ ] **Step 4: Stop** when the total is 8.0 or more, or after round 4. In
  `REVIEW.md`, write the final score and any problems still open. Commit.

---

### Task 7: Adapt v2

Follow spec section 8 exactly. Its main rule: change content and pages, not
design.

- [ ] **Step 1: Copy** `design-v2/` (the built root pages, `assets/`, `src/`,
  `build.py`, `docs/IA.md`) to `concepts/kuroshio/`, without `.git`, `.claude`
  and `.DS_Store`.
- [ ] **Step 2: Local images.** Find every `wsrv.nl` link. Map each to its file in
  `src/images/`. Make the same width with `images.mjs`. Replace the link. Images
  that are not in `src/images/` are listed in the report and left as they are.
- [ ] **Step 3: Add `event.html` and `day.html`** as new files in
  `concepts/kuroshio/src/pages/`, with the same content as the other concepts, and
  using only v2's existing classes and components. Build with `build.py`.
- [ ] **Step 4: Check home, `en.html` and `ja.html`** against `shared.json`.
  Change only facts that are wrong or missing. Do not rewrite the copy's style.
- [ ] **Step 5: Check, shoot and score once** with the Task 6 reviewer. Write
  `concepts/kuroshio/REVIEW.md` with one round only, and the line
  "v2 is scored once, with no improvement rounds, as the spec says."
- [ ] **Step 6: Commit:** `feat(concepts): v2 copy with the shared pages and local images`.

---

### Task 8: Comparison page

**Files:** `concepts/index.html`, `concepts/compare/`.

- [ ] **Step 1: Prepare screenshots.** For each of the four options (光譜, 橋,
  觀點, 黑潮 = v2), convert `index-1440-fold.png`, `index-390.png` (top 1600 px
  only) and `day-1440.png` (top 1600 px only) to WebP quality 70 in
  `concepts/compare/`. Add v1: take the same three shots from the built Astro
  site (`npm run build`, then serve `dist/`) with the same Chrome method.
- [ ] **Step 2: Build the page** in TW Mandarin, in a neutral style that belongs
  to none of the options. For each option: its name, main audience, its idea in
  one sentence, where the idea comes from, the three screenshots, links to its 5
  pages, and its final review score marked "AI 自評，非評審結果".
  - v1 gets the same block, with "已完成全部內容" (all content done) as its idea.
  - The v2 block says which pages we added.
  - At the end, three questions in separate groups: 視覺風格 (look),
    網站架構 (structure), 內容與功能 (content and function).
- [ ] **Step 3: Check and shoot** the page with `check.mjs` and `shoot.mjs`. The
  tools work on a folder, so run them on a temporary folder that holds only
  `index.html` and `compare/`, then delete it.
- [ ] **Step 4: Commit:** `feat(concepts): comparison page`.

---

### Task 9: Final verification

- [ ] **Step 1:** Run `check.mjs` on all four folders. All must print `OK`.
- [ ] **Step 2:** Run `npm test` and `npm run build`. The concepts must not break
  the Astro site. Expected: the same test count as before this work, all passing.
- [ ] **Step 3:** `git grep -n "wsrv.nl\|fratwn.org/images" concepts/` must find
  nothing.
- [ ] **Step 4:** Report: each option's score and its main open
  problems, the opinion author counts, and how to preview
  (`node concepts/tools/serve.mjs`, then open `http://127.0.0.1:4410/`).
