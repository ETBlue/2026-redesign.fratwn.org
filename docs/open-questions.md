# Open questions for the owner

Things that need a person to decide. Each one says what happens if nobody
decides, so nothing is blocked while it waits.

Settled decisions live in [`decisions.md`](decisions.md). This file is only for
what is still open.

| # | Question | Ask | Decide before |
|---|---|---|---|
| Q1 | The FAO photo | 福和會 | Not blocking. Revisit any time. |
| Q4 | The 3.39 GB of original photos | 福和會 | **The DNS change** |
| Q5 | The news of 2025-10-29, which the old site lost | 福和會 | Not blocking. No deadline. |
| Q6 | The repeated press-link labels | 福和會 | Not blocking. No deadline. |
| Q7 | The English text of the six value points on the home page and on 保守價值 | 福和會 | Not blocking. No deadline. |
| Q8 | Dates and spellings in the 關於本會 timeline and roster; one year in 出版品 | 福和會 | Not blocking. No deadline. |
| Q9 | The introduction text on 關於本會 | 福和會 | Not blocking. No deadline. |
| Q10 | The country of each 國際交流 event | 福和會 | Not blocking. No deadline. |
| Q11 | The English and Japanese texts of six events | 福和會 | Not blocking. No deadline. |
| Q12 | Two English pieces listed under 保守觀點 | 福和會 | Not blocking. No deadline. |
| Q13 | The Japanese and English text of the 404 page | 福和會 | Not blocking. No deadline. |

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

## Q5. The news of 2025-10-29, which the old site lost

**What.** `2025-10-29` in 十分鐘知天下 has no content on the old site. The URL
`https://www.fratwn.org/20251029.html` returns HTTP 200, but the whole file is
140 bytes: a link to a stock photo and nothing else. The day was lost before this
migration started, so the website cannot give it back.

The archive index keeps the date so the count stays honest, and the coverage test
lists it as the one allowed exception. All 2,224 other days are migrated.

**To decide.** Does 福和會 still have the news of that day somewhere else, for
example in the editors' own files? If yes, send the items of the day: for each
one the area, the country, the text and the link, and which items were the 焦點.

**If the content is found.** It goes into
`src/content/daily-news/days/2025/20251029.yaml`, in the same form as the days
next to it. The entry for this date is then removed from `KNOWN_LOSSES` in
`scripts/build-coverage-inventory.mjs`, and the old address `20251029.html` is
pointed at the new day page.

**If nobody decides.** Nothing changes. The 2025 index shows 29 October in grey,
with no link.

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
| 2 | Timeline, English | 2026.01.17: third Left-Right Forum | Settled. The list said 2026.01.07; the old site now says 2026.01.17, and so does this site |
| 3 | Timeline, English | "Constiutional", "pre-recoded vedio", "FTaiwanese Companies and Organizationss" | Spelling |
| 4 | Roster, English | "Excutive Director" (three people), "Brain Wu", "Yu-His Liu", "The University of Taxas" | Spelling |
| 5 | Main menu and page title, Japanese | The menu says 当会について; the page title says 本会について | One wording for both |
| 6 | Timeline, English and Japanese | English has 42 of the 48 entries, Japanese 37 | The missing entries are shown in TW Mandarin, with a mark. Translations are welcome |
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
| 2026-08-08 | 「民主之盾」台日美三邊合作機制倡議，第一次政經模擬推演 | jp, us | Read from the title. It is also in the 台灣 column of 國際夥伴交流 on the home page (`alliance: tw`). |

**Until then.** The pages use the values above. To change one, edit the
event's `countries` line; the pages and the counts follow.

---

## Q11. The English and Japanese texts of six events

**What.** The old site once showed an English and a Japanese text for these
six events. Its pages of 2026-12-25 show them in TW Mandarin only. This site
still has the English and Japanese texts: 12 files, `en.md` and `ja.md` in each
event's folder.

| Date | Event | Folder |
|---|---|---|
| 2019-10-27 | 福和會10月憲政研討會 | `src/content/events/20191027/` |
| 2019-10-27 | 福和會慶祝晚宴 | `src/content/events/20191027-2/` |
| 2020-10-29 | 福和會追思倡議發起人李席舟長老 | `src/content/events/20201029/` |
| 2021-01-05 | 「潔車自愛．擦亮台灣」彰化起跑 | `src/content/events/20210105/` |
| 2021-03-27 | 福和會台南文化巡禮二日遊 | `src/content/events/20210327/` |
| 2022-03-02 | 福和會歡迎美國前國務卿龐培歐訪台 | `src/content/events/20220302/` |

**To decide.** For each event: keep the English and Japanese texts, or take
them off.

**If nobody decides.** The texts stay. The English and Japanese pages of these
six events show them as before. To take one off, delete its `en.md` or `ja.md`;
the page then shows the TW Mandarin text with a mark.

---

## Q12. Two English pieces listed under 保守觀點

**What.** The old English and Japanese home pages show these two pieces among
the newest three. The old 保守價值 pages in English and Japanese do not list
them. This site has no separate list for the home page, so both pieces are in
the 保守觀點 list of the English pages and of the Japanese pages, at their place
by date.

| Thumbnail date | English title | Japanese title | Link |
|---|---|---|---|
| 2026-09-01 | Chiang Wan-an’s absurd moves | 蔣万安氏の不可解な対応(英語) | <https://www.taipeitimes.com/News/editorials/archives/2026/09/04/2003863645> |
| 2026-03-24 | Supporting energy diversification | エネルギー多様化の推進(英語) | <https://www.taipeitimes.com/News/editorials/archives/2026/03/26/2003854475> |

**Where.** `HOME_ONLY` in `scripts/extract-opinions.mjs` names the two links.
The script writes them into `src/content/opinions/en.yaml` and `ja.yaml`.

**To decide.** Do the two pieces belong in the 保守觀點 list?

**If nobody decides.** They stay in the two lists. To take one out, remove its
link from `HOME_ONLY` and run `npm run opinions`, then `npm run coverage`.

---

## Q13. The Japanese and English text of the 404 page

**What.** The 404 page is the page a visitor sees at an address that does not
exist. Its sentences are new interface text. The Japanese and English ones
were written for this site and nobody from 福和會 has read them. The names of
the linked pages are not new: they are the names the main menu uses.

| | 華語 | Japanese | English |
|---|---|---|---|
| Title | 找不到這個頁面 | ページが見つかりません | Page not found |
| Sentence | 這個網址沒有對應的頁面。頁面可能已經搬移，或是網址有誤。 | このアドレスにはページがありません。ページが移動したか、アドレスが正しくない可能性があります。 | There is no page at this address. The page may have moved, or the address may be wrong. |
| Line above the links | 可以從這些頁面繼續： | 次のページからご覧ください。 | You can go on from one of these pages: |

**Where.** `NOT_FOUND` in `src/lib/not-found.ts`. To see the page, open any
address that does not exist, for example `/ja/abc`.

**To decide.** Are the Japanese and English sentences right? The 華語 ones can
be changed in the same place.

**If nobody decides.** The page keeps these sentences. To change one, edit it
in `src/lib/not-found.ts` and run `npm run build`, then `npm test`.
