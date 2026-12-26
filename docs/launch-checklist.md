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
| How much | 3.39 GB, about 1,100 files when it was counted. The old site has added about 100 event photos since then, so the bucket is bigger now. |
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

The site is built for a test address today. Two environment variables set the
address, and `astro.config.mjs` reads them:

| Variable | Default (the test address) | On the real domain |
|---|---|---|
| `SITE_URL` | `https://etblue.github.io` | `https://www.fratwn.org` |
| `BASE_PATH` | `/2026-redesign.fratwn.org` | `/` |

Every link on the site is built from those two values, so they must change
before the switch, not after. After the change, build the site and run
`npm run check:links`. It checks every link, canonical URL and sitemap URL of
the build. Then open a few pages.

[`deploy-cloudflare.md`](deploy-cloudflare.md) has all the variables, the
one-time setup on Cloudflare and GitHub, and what changes for the real launch.

---

## 3. What the redirects cover

**2,301 old addresses lead to the new site.** Every `.html` file the old site
served is covered. Someone who clicks an old link, an old search result or an
old bookmark lands on the same content in the new design.

| Shape of the old address | Example | Where it lands now | How many |
|---|---|---|---:|
| A day of 十分鐘知天下, in a year folder | `2024news/20241231.html` | `/zh-tw/conservative-values/daily-news/2024-12-31/` | 1,501 |
| A day of 十分鐘知天下, at the top level | `20260810.html` | `/zh-tw/conservative-values/daily-news/2026-08-10/` | 724 |
| A year archive of events | `Domestic2023.html`, `DomesticEN2021.html`, `International2025JP.html` | `/zh-tw/domestic/2023/`, `/en/domestic/2021/`, `/ja/international/` | 45 |
| A 十分鐘知天下 year index | `DailyNews2023.html` | `/zh-tw/conservative-values/daily-news/2023/` | 6 |
| The 十分鐘知天下 index | `DailyNews.html` | `/zh-tw/conservative-values/daily-news/` | 1 |
| The quiz | `LeftorRight.html` | `/zh-tw/conservative-values/left-or-right/` | 1 |
| A top-level page | `Domestic.html`, `AboutEN.html`, `Conserve.html`, `index.html` | `/zh-tw/domestic/`, `/en/about/`, `/zh-tw/conservative-values/`, `/zh-tw/` | 15 |
| A statement page | `2020news/Z20210121.html` | `/zh-tw/conservative-values/articles/2021-01-21-us-policy-unchanged/` | 8 |
| **Total** | | | **2,301** |

One of the 724 top-level days, `20251029.html`, never had a page on the old
site (section 6). Its address lands on the 十分鐘知天下 index.

**How an old address is answered depends on the host.**

| Host | What answers |
|---|---|
| Cloudflare | 2,231 addresses get a real redirect (HTTP 301) from the server: all 2,225 day addresses and the 6 十分鐘知天下 year indexes. The other 70 are forwarding pages: 69 files, and `index.html`, which is the home address itself. |
| GitHub Pages (the test address) | All 2,301 are forwarding pages. GitHub Pages cannot send a 301. |

A forwarding page is a small HTML page at the old address. It sends the browser
to the new address at once. With either kind the visitor sees the new page and
has to do nothing. [`deploy-cloudflare.md`](deploy-cloudflare.md) explains the
rules.

**Links to one event still work too.** The old site pointed at a single event
with an address ending in `#` and a date, like `Domestic.html#20260502`. The
part after `#` never reaches the server, so a server redirect cannot read it.
That is why 70 addresses stay forwarding pages on every host: each carries a
small script that reads the `#` part and sends the visitor to that one event's
page. 66 such `#` names are known, for the 60 events.

---

## 4. What to check after the DNS change

A short walk-through. Do it on a phone and on a computer if you can.

1. Open `https://www.fratwn.org/`. The TW Mandarin home page should appear.
2. Switch the language to 日本語, then to EN. The page should stay on the same
   part of the site and change language.
3. Click through the four sections in the top row: 保守價值, 國內活動, 國際交流,
   關於本會. Each should open and show its own name marked in the top row.
4. Open 關於本會 and click its four tabs: 關於本會, 大事紀, 福和會成員, 出版品.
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

Nine questions are waiting for 福和會, and one more entry is for information
only. None of them blocks the launch. Only Q4 has a deadline. They are in
[`open-questions.md`](open-questions.md).

| # | Question | Blocks the launch? |
|---|---|---|
| Q1 | One photo on three 萊豬 statements is still loaded from FAO's own website. Copy it in with a credit, or drop it. | No |
| Q4 | The 3.39 GB of original photos — section 1 of this page. | **The backup has a deadline: the DNS change.** |
| Q5 | The news of 2025-10-29, which the old site lost — section 6 of this page. Does 福和會 still have it somewhere else? | No |
| Q6 | 35 event pages print a press label twice: once as plain text, once as a working link. Cosmetic only. | No |
| Q7 | The English text of the six value points on the home page and on 保守價值. | No |
| Q8 | Dates and spellings in the 關於本會 timeline and roster, and one year in 出版品. | No |
| Q9 | The introduction text on 關於本會. | No |
| Q10 | The country of each 國際交流 event. | No |
| Q11 | The English and Japanese texts of six events. | No |
| Q12 | Two English pieces listed under 保守觀點. | No |
| Q13 | The Japanese and English text of the 404 page. | No |

---

## 6. One day of 2025 has no page, and the old site has none either

**The 十分鐘知天下 page for 2025-10-29 has no content, and the website cannot
bring it back.** Only 福和會 can, if the news of that day is still kept somewhere
else. This is about that one date, 29 October 2025. The days before and
after it, 2025-10-28 and 2025-10-30, are both on the new site.

The old site lists that date in its 2025 index, but the page it points at,
`20251029.html`, holds no news. The whole file is 140 bytes: a link to a stock
photo and nothing else. The old site still answers that way today. The day was
lost on the old site before this work started.

All 2,224 other days are in the new site. The 2025 index keeps 29 October in the
calendar, shown in grey and not clickable, so the count stays honest. The old
address `20251029.html` lands on the 十分鐘知天下 index.

This is not a fault of the new site. It is written down here, in
[`open-questions.md` Q5](open-questions.md), and in the coverage test, which
allows this one date and no other. Q5 asks 福和會 for the news of that day and
says what to send. When it arrives, the day gets its page like any other.

---

## What was checked

Counted again on 2026-12-26.

| Check | Result |
|---|---|
| Content of the old site served by the new one | 2,915 of 2,918 items (`npm run coverage`, [`coverage-report.md`](coverage-report.md)). The three exceptions are known: 2025-10-29 above, one card that was a navigation link, and one card the old page showed twice |
| Links to the old address left in the new site | 0 in the source, 0 in the 11,807 built files |
| Old addresses that lead to the new site | 2,301 — every `.html` file the old site served. Each one lands on a page that exists. `npm run check:links` checks every forwarding page and every redirect rule of a build |
| Unknown addresses | Every build has `404.html`, a page in the site's own design with the message in TW Mandarin, Japanese and English. GitHub Pages and Cloudflare both show it for an unknown address. It is never indexed. See [`deploy-cloudflare.md`](deploy-cloudflare.md) |
| Tests | 1,530 pass, and pass again in America/New_York and in Asia/Tokyo |
| Size of the repository | 385 MB of tracked content in 6,863 files. The migration plan set a limit of 400 MB. No test checks it |
