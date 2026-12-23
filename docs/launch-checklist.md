# Launch checklist

For the owner and for 福和會. Written in plain language, not for a developer.

The new site replaces the old one on the same address, `www.fratwn.org`. The old
files go away on that day. This page says what to do before the switch, what the
switch keeps working, and what to check afterwards.

Work through it in order. Section 1 has a deadline. Sections 2 to 5 do not.

---

## 1. Back up the original photos. Do this first.

**This is the only thing on this page that can be lost for good.**

| | |
|---|---|
| What | The full-size camera originals of the event photos |
| How much | 3.39 GB, about 1,100 files |
| Where they are | The old S3 bucket, and nowhere else |
| Deadline | Before the bucket is shut down |

The website does not need them. This repository holds a 1600 px copy of every
one of them in `src/images/`, and that is what the pages show. Nothing on the
new site will break.

But 福和會's own photo archive would be gone. Once the bucket is deleted, no
copy exists. **Download the whole bucket to 福和會's own storage before the DNS
change.**

The full note is [`open-questions.md` Q4](open-questions.md).

---

## 2. Two settings a developer changes before the switch

The site is built for a test address today. Two lines in `astro.config.mjs` say
so:

```
site: 'https://etblue.github.io',
base: '/2026-redesign.fratwn.org',
```

On the real domain they become:

```
site: 'https://www.fratwn.org',
base: '/',
```

Every link on the site is built from those two lines, so they must change before
the switch, not after. After the change, run `npm run build` and open a few
pages to check the links.

---

## 3. What the redirects cover

**2,156 old addresses redirect to the new site.** Every `.html` file the old site
served has a redirect. Someone who clicks an old link, an old search result or an
old bookmark lands on the same content in the new design.

| Shape of the old address | Example | Where it lands now | How many |
|---|---|---|---:|
| A day of 十分鐘知天下, in a year folder | `2024news/20241231.html` | `/zh-tw/conservative-values/daily-news/2024-12-31/` | 1,501 |
| A day of 十分鐘知天下, at the top level | `20260810.html` | `/zh-tw/conservative-values/daily-news/2026-08-10/` | 587 |
| A year archive of events | `Domestic2023.html`, `DomesticEN2021.html`, `International2025JP.html` | `/zh-tw/domestic/2023/` and the like | 37 |
| A 十分鐘知天下 year index | `DailyNews2023.html` | `/zh-tw/conservative-values/daily-news/2023/` | 6 |
| The 十分鐘知天下 index | `DailyNews.html` | `/zh-tw/conservative-values/daily-news/` | 1 |
| The quiz | `LeftorRight.html` | `/zh-tw/conservative-values/left-or-right/` | 1 |
| A top-level page | `Domestic.html`, `AboutEN.html`, `Conserve.html`, `index.html` | `/zh-tw/domestic/`, `/en/about/`, `/zh-tw/conservative-values/`, `/zh-tw/` | 15 |
| A statement page | `2020news/Z20210121.html` | `/zh-tw/conservative-values/articles/2021-01-21-us-policy-unchanged/` | 8 |
| **Total** | | | **2,156** |

**The 保守價值 addresses changed on 2026-09-25**, after all of these redirects were
written (decision 31). Every page of that section now sits under
`/{locale}/conservative-values/`, the way 關於本會's pages sit under
`/{locale}/about/`. The redirects above were re-pointed with it and were checked
again: all 2,156 land on a page that exists.

**Links to one event still work too.** The old site pointed at a single event
with an address ending in `#` and a date, like `Domestic.html#20260502`. A
fragment like that never reaches the server, so 62 of the redirect pages carry a
small script that reads it and sends the visitor to that one event's page. 61
such dates are known.

What a redirect does: the old address answers with a page that immediately
forwards the browser to the new address. The visitor sees the new page. Nobody
has to do anything.

---

## 4. What to check after the DNS change

A short walk-through. Do it on a phone and on a computer if you can.

1. Open `https://www.fratwn.org/`. The Chinese home page should appear.
2. Switch the language to 日本語, then to EN. The page should stay on the same
   part of the site and change language.
3. Click through the four sections in the top row: 保守價值, 國內活動, 國際交流,
   關於本會. Each should open and show its own name marked in the top row.
4. Open 關於本會 and click its three tabs: 大事紀, 福和會成員, 出版品.
5. On 出版品, open one PDF. It should open in a new tab and come from
   `www.fratwn.org`, not from anywhere else.
6. Open 保守價值 and click its four tabs: 保守價值, 保守觀點, 左右大測驗, 十分鐘知天下. The
   address should stay inside `/conservative-values/` on all four, for example
   `https://www.fratwn.org/zh-tw/conservative-values/left-or-right/`.
7. On 十分鐘知天下, open one day, for example 2026年8月10日. Then use 前一天 and
   後一天 to move between days. That day's address should be
   `https://www.fratwn.org/zh-tw/conservative-values/daily-news/2026-08-10/`.
8. Open one event page with photos and check the pictures load.
9. Paste an old address into the browser and check it forwards:
   - `https://www.fratwn.org/Domestic.html`
   - `https://www.fratwn.org/Domestic.html#20260502`
   - `https://www.fratwn.org/LeftorRight.html` → 左右大測驗
   - `https://www.fratwn.org/DailyNews.html` → 十分鐘知天下
   - `https://www.fratwn.org/DailyNews2023.html` → 十分鐘知天下 2023
   - `https://www.fratwn.org/2024news/20241231.html` → 2024年12月31日
   - `https://www.fratwn.org/20260810.html` → 2026年8月10日
   - `https://www.fratwn.org/2020news/Z20210121.html` → that statement
10. Scroll to the bottom of any page. The contact block should show the phone,
    the e-mail, the address and the donation account. Tap the phone number on a
    phone and check it offers to call.
11. Check the two social links at the bottom: Facebook and X.

If something on this list does not work, write down the address you were on and
what you saw.

---

## 5. What is still open

Three questions are waiting for 福和會. None of them blocks the launch. They are
in [`open-questions.md`](open-questions.md).

| # | Question | Blocks the launch? |
|---|---|---|
| Q1 | One photo on three 萊豬 statements is still loaded from FAO's own website. Copy it in with a credit, or drop it. | No |
| Q4 | The 3.39 GB of original photos — section 1 of this page. | **The backup has a deadline.** |
| Q6 | 35 event pages print a press label twice: once as plain text, once as a working link. Cosmetic only. | No |

---

## 6. One day is gone, and it was already gone

**2025-10-29 of 十分鐘知天下 has no content, and nothing here can bring it back.**

The old site lists that date in its index, but the page it points at holds no
news. The whole file is 140 bytes: a link to a stock photo and nothing else. The
day was lost on the old site before this work started.

All 2,087 other days are in the new site. The index keeps 2025-10-29 in the list,
shown in grey and not clickable, so the count stays honest.

Please do not report this as a fault after the launch. It is written down here,
in [`open-questions.md` Q5](open-questions.md), and in the coverage test, which
allows this one date and no other.

---

## What was checked before this page was written

| Check | Result |
|---|---|
| Content of the old site served by the new one | 2,719 of 2,720 items; the one exception is 2025-10-29 above |
| Links to the old address left in the new site | 0 in the source, 0 in the 8,703 built files |
| Old addresses that redirect | 2,156 — every `.html` file the old site served. Each one was re-checked after the 保守價值 addresses changed, and all 2,156 land on a page that exists |
| Tests | 780 pass, and pass again in America/New_York and in Asia/Tokyo |
| Size of the repository | 306 MB of content, under the 400 MB budget |
