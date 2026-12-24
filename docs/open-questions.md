# Open questions for the owner

Things that need a person to decide. Each one says what happens if nobody
decides, so nothing is blocked while it waits.

Settled decisions live in [`decisions.md`](decisions.md). This file is only for
what is still open.

| # | Question | Ask | Decide before |
|---|---|---|---|
| Q1 | The FAO photo | 福和會 | Not blocking. Revisit any time. |
| Q4 | The 3.39 GB of original photos | 福和會 | **The DNS change** |
| Q5 | The day the old site lost | nobody — for information | — |
| Q6 | The repeated press-link labels | 福和會 | Not blocking. No deadline. |
| Q7 | The English text of the six value points on the home page and on 保守價值 | 福和會 | Not blocking. No deadline. |
| Q8 | Dates and spellings in the 關於本會 timeline and roster; one year in 出版品 | 福和會 | Not blocking. No deadline. |
| Q9 | The introduction text on 關於本會 | 福和會 | Not blocking. No deadline. |
| Q10 | The country of each 國際交流 event | 福和會 | Not blocking. No deadline. |

**Q2 and Q3 were answered on 2026-09-21.** Both are now decision 26 in
[`decisions.md`](decisions.md): the three people's English names, and the fact
that "Confluence" is 福和會's own translation of 國是論壇 rather than a typo. The
numbers Q1, Q4 and Q5 are left as they are, so an older note that mentions one
still points at the right thing.

---

## Q1. The FAO photo stays an external link

**What.** Three 萊豬 statements — 2020-11-10, 2020-12-07 and 2020-12-29 — show a
photo of a printed Codex Alimentarius Commission document. It illustrates the
word CODEX in the text.

**Where it comes from.** `https://www.fao.org/typo3temp/pics/6b3db05a23.jpg`,
710×474, 39.9 KB. It is FAO's own material and carries no licence statement.

**Current state.** The redesign loads it from fao.org, the same as the old site
does. It is **the only picture on this site loaded from another organisation.**

**What can happen next.** Copy it in with a credit line, or drop it. The text of
all three statements is complete without it.

**Risk while it waits.** If FAO moves the file, three pages show a broken image.
The text is unaffected.

---

## Q4. The 3.39 GB of original photos — this one has a deadline

**What.** The full-size camera originals of every event photo live on the old S3
bucket, and only there. 3.39 GB, about 1,100 files.

The website does not need them: `src/images/` holds 1600 px copies of all of
them, and those are what the pages show. The redesign no longer links to the
originals (decision 23).

**The deadline.** They disappear when that bucket is shut down. **福和會 must
take their own backup before the DNS change.** After the bucket is gone, nothing
can bring them back.

**This is the only item in this file that can lose something permanently.**

---

## Q5. One day the old site had already lost

**For information. Nothing to decide.**

`2025-10-29` in 十分鐘知天下 has no content on the old site. The URL
`https://www.fratwn.org/20251029.html` returns HTTP 200, but the whole file is
140 bytes: a link to a stock photo and nothing else. The day was lost before this
migration started.

The archive index keeps the date so the count stays honest, and the coverage test
lists it as the one allowed exception. All 2,087 other days are migrated.

---

## Q6. The repeated press-link labels in 35 event files

**Nothing is blocked. 福和會 decides. Until they answer, the files stay as they
are.**

**What it is.** 35 event pages end their text with a run of short plain-text
lines — 直播連結, 民視新聞網報導, 中央社報導 — and the same words appear again
just below, as real links, under the 相關報導 heading. The reader sees the label
twice: once as dead text, once as a link that works.

269 paragraphs are affected, all of them in `zh-tw.md`. No `ja.md` or `en.md`
file has one: the translations were written from the prose, not from the link
list.

**Why it happens.** On the old site the label *was* the link. The markup is:

```html
<a target="_blank" href="https://video.ltn.com.tw/..."><p>自由時報報導</p></a>
```

The `<p>` sits inside the `<a>`. `scripts/migrate-legacy.mjs` reads the two
halves separately and both selectors match this one element:

- `article.querySelectorAll('p')` collects every paragraph, including this one,
  and writes it into the Markdown body.
- `article.querySelectorAll('a[href]')` collects the URL and the same text, and
  writes it into `event.yaml` as a `links[]` entry.

So the URL moved to `event.yaml` and the text stayed in the prose. Nothing was
lost; one thing was copied.

**The change that would remove them.** One line in
`scripts/migrate-legacy.mjs`, in the `body` chain (around line 96):

```js
  const body = [...(article?.querySelectorAll('p') ?? [])]
    .filter((p) => !p.closest('a[href]'))        // <- this line
    .map((p) => p.textContent.trim())
    .filter(Boolean);
```

It drops a paragraph that is itself a link. It matches on the markup, not on the
text, so a sentence that happens to read like a link label is never touched.

After the change, `node scripts/migrate-legacy.mjs` rewrites the 35 files and
removes 269 paragraphs. `event.yaml` is not touched, so every link keeps
working.

**Risk while it waits.** Cosmetic only. The 35 pages show each press label
twice. Every link works, and no content is missing.

**The 35 files, with how many repeated paragraphs each one has**

| File | Repeated paragraphs |
|---|---:|
| `src/content/events/20250106/zh-tw.md` | 30 |
| `src/content/events/20240413/zh-tw.md` | 29 |
| `src/content/events/20240521/zh-tw.md` | 22 |
| `src/content/events/20210105/zh-tw.md` | 19 |
| `src/content/events/20230801/zh-tw.md` | 19 |
| `src/content/events/20250426/zh-tw.md` | 16 |
| `src/content/events/20251018-2/zh-tw.md` | 14 |
| `src/content/events/20210613/zh-tw.md` | 9 |
| `src/content/events/20221225/zh-tw.md` | 9 |
| `src/content/events/20201003/zh-tw.md` | 8 |
| `src/content/events/20240907/zh-tw.md` | 8 |
| `src/content/events/20230701/zh-tw.md` | 7 |
| `src/content/events/20240201/zh-tw.md` | 7 |
| `src/content/events/20260411/zh-tw.md` | 7 |
| `src/content/events/20250921/zh-tw.md` | 6 |
| `src/content/events/20260411-2/zh-tw.md` | 6 |
| `src/content/events/20220127/zh-tw.md` | 5 |
| `src/content/events/20221022/zh-tw.md` | 4 |
| `src/content/events/20230408/zh-tw.md` | 4 |
| `src/content/events/20231028/zh-tw.md` | 4 |
| `src/content/events/20241221/zh-tw.md` | 4 |
| `src/content/events/20260117/zh-tw.md` | 4 |
| `src/content/events/20260502/zh-tw.md` | 4 |
| `src/content/events/20200813/zh-tw.md` | 3 |
| `src/content/events/20240712/zh-tw.md` | 3 |
| `src/content/events/20250816/zh-tw.md` | 3 |
| `src/content/events/20251018/zh-tw.md` | 3 |
| `src/content/events/20251211/zh-tw.md` | 3 |
| `src/content/events/20210625/zh-tw.md` | 2 |
| `src/content/events/20250927/zh-tw.md` | 2 |
| `src/content/events/20201219/zh-tw.md` | 1 |
| `src/content/events/20210327/zh-tw.md` | 1 |
| `src/content/events/20220820/zh-tw.md` | 1 |
| `src/content/events/20230824/zh-tw.md` | 1 |
| `src/content/events/20260418/zh-tw.md` | 1 |
| **Total** | **269** |

---

## Q7. The English text of the six value points on the English pages

**What.** The home page and the first tab of 保守價值 show the six value
points of 保守價值 around the table. 福和會 wrote them in TW Mandarin and in
Japanese. It wrote no English version. So the two English pages show a draft
translation of the TW Mandarin lines. Nothing on the page marks it as a draft; this question is the record.

**The text to review.**

| # | TW Mandarin (the organisation's own text) | English (draft translation) |
|---|---|---|
| 1 | 以穩健的方式，務實的解決問題 | Solve problems in a steady and practical way |
| 2 | 以可永續的經營思維來發展進步 | Pursue progress with a sustainable, long-term mindset |
| 3 | 尊重個人權利，人人有平等機會 | Respect individual rights; equal opportunity for everyone |
| 4 | 維護市場自由，減少政府干預 | Defend free markets; reduce government intervention |
| 5 | 反對激進與顛覆 | Oppose radicalism and subversion |
| 6 | 反對共產主義極權專制 | Oppose communist totalitarian dictatorship |

**Where it is.** `VALUE_POINTS_EN_DRAFT` in `src/lib/value-points.ts`. Two
pages use it: the English home page and the first tab of the English 保守價值
page (`/en/conservative-values/`). That page also keeps the Barry Goldwater
quotation, under the table.

**To decide.** For each line: approve it, or give the wording 福和會 wants.

**If nobody decides.** The draft stays on the two English pages. When the text
is approved or replaced, update `VALUE_POINTS_EN_DRAFT` and its comment.

## Q8. Dates and spellings in the 關於本會 timeline and roster

**What.** The pages show the organisation's own text as it is written. While
the timeline was tied to the event pages, these points came up. None is
changed on the site; each needs the organisation's answer.

| # | Where | What the text says | What to check |
|---|---|---|---|
| 1 | Timeline, all languages | 2021.06.25: thanks to Japan in 產經新聞. 2021.06.13: 400,000 masks to Japan | The event pages give these two the opposite dates (06.13 the newspaper, 06.25 the masks). Which is right? |
| 2 | Timeline, English | 2026.01.07: third Left-Right Forum | The TW Mandarin list and the event page say 2026.01.17 |
| 3 | Timeline, English | "Constiutional", "pre-recoded vedio", "FTaiwanese Companies and Organizationss" | Spelling |
| 4 | Roster, English | "Excutive Director" (three people), "Brain Wu", "Yu-His Liu", "The University of Taxas" | Spelling |
| 5 | Main menu and page title, Japanese | The menu says 当会について; the page title says 本会について | One wording for both |
| 6 | Timeline, English and Japanese | English has 37 of the 45 entries, Japanese 31 | The missing entries are shown in TW Mandarin, with a mark. Translations are welcome |
| 7 | 出版品 | 企業精神治國 prints no year on its page | In which year was it published? Until then the page shows no year for it |

**Until then.** The timeline ties each entry to the event it describes
(`ENTRY_EVENT` and `SAME_ENTRY` in `src/lib/about-timeline.ts`) and shows the
date as the list writes it.

---

## Q9. The introduction text on 關於本會

**What.** The first page of 關於本會 has a short introduction in five parts,
in TW Mandarin, Japanese and English. It is a draft made from the
organisation's published texts. It waits for the organisation's check.

**Where.** `src/lib/about-intro.ts` holds the three texts.

---

## Q10. The country of each 國際交流 event

**What.** 國際交流 is listed by country. Each event names its countries: where
its partners or guests are from, or where the event was. The values below are
a draft, read from each event's title and text. They need a check. An event
with two or more countries is on the page of each.

**Where.** `countries` in each event's `event.yaml` (ISO 3166 codes in lower
case). The names are in `src/lib/countries.ts`.

| Date | Event | Countries | To check |
|---|---|---|---|
| 2019-02-27 | 美國保守政治行動大會CPAC 2019 | us |  |
| 2019-08-31 | 日本保守政治行動大會J-CPAC 2019 | jp |  |
| 2019-12-14 | 福和會「強化日本與台灣策略夥伴關係」國際論壇 | jp, us | 美國 is here for the recorded speech from the United States. Should it be? |
| 2020-04-28 | 福和會捐贈防護衣及防護面罩助日本防疫 | jp |  |
| 2021-02-08 | 福和會捐贈北海道20萬片口罩支持日本抗疫 | jp |  |
| 2021-02-19 | 「救救無尾熊，澳洲紅酒喝起來」聲援澳洲活動 | au | The only event for 澳洲. |
| 2021-06-13 | 福和會參與在產經新聞登報感謝日本贈台灣疫苗 | jp |  |
| 2021-06-25 | 福和會捐贈日本40萬片口罩回報日本贈台灣疫苗 | jp |  |
| 2022-01-27 | 日本疫情復燃，福和會承辦捐贈日本100台血氧計 | jp |  |
| 2023-08-24 | 福和會2023訪日 | jp |  |
| 2024-07-12 | 福和會協辦並參與日本戰略研究論壇第四屆「台灣海峽危機政策模擬」兵棋推演 | jp |  |
| 2025-01-06 | 福和會「邁向世界永久和平：美台的共同使命」論壇 | us | The panel also had a guest from a European organisation. Add a country? |
| 2025-10-18 | 愛、信念、勇氣──查理柯克紀念會 | us | A commentator from Japan took part. Add 日本? |
| 2026-04-11 | 「民主之盾：第一島鏈全社會韌性合作」論壇 | us, jp, kr, ph | Guests came from four countries; all four are listed. |

**Until then.** The pages use the values above. To change one, edit the
event's `countries` line; the pages and the counts follow.
