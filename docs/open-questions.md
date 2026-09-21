# Open questions for the owner

Things that need a person to decide. Each one says what happens if nobody
decides, so nothing is blocked while it waits.

Settled decisions live in [`decisions.md`](decisions.md). This file is only for
what is still open.

| # | Question | Ask | Decide before |
|---|---|---|---|
| Q1 | The FAO photo | 福和會 | Not blocking. Revisit any time. |
| Q2 | "Confluence" or "conference" in one URL | 福和會 | The site goes public |
| Q3 | English spellings of three people's names | 福和會 / the people | The site goes public |
| Q4 | The 3.39 GB of original photos | 福和會 | **The DNS change** |
| Q5 | The day the old site lost | nobody — for information | — |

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

## Q2. "Confluence" or "conference"

**What.** The 2022-01-15 event is 福和會2022青年國安論壇. 福和會's own English
title calls it a "Youth National Security **Confluence**". That reads like a typo
for "conference", but it is their own word, so we did not change it.

**The URL waiting on this:** `/{locale}/events/2022-01-15-…/`.

**Decided so far.** The owner will ask 福和會 first. Until then the slug for this
one event is left empty, so the URL is the date alone:
`/zh-tw/events/2022-01-15/`.

**What to do with the answer.** Put the word in `slug:` in
`src/content/events/20220115/event.yaml`, run `node scripts/generate-slugs.mjs
--write`, then `npm run coverage`, and commit. Nothing else changes: no other
page links to this by slug.

---

## Q3. Three people's names in English

**What.** Three URLs contain a person's name. The English spellings were
translated for this migration and are **guesses**. A person's name should be
spelled the way they spell it.

The three URLs stay at their date alone until an answer arrives, for example
`/zh-tw/events/2023-08-01/`.

| Date | Person | Guess, waiting and NOT in the URL |
|---|---|---|
| 2020-10-29 | 李席舟長老 | `lee-hsi-chou` |
| 2023-08-01 | 林逸民理事長 | `lin-yi-min` |
| 2022-12-25 | 曾聖光 | `tseng-sheng-kuang` |

李席舟 lived in the US and 林逸民 publishes in English, so both very likely have
a spelling they used themselves. 曾聖光 is Sakizaya and was reported worldwide
after he died in Ukraine, so a published spelling exists.

These names are safe and need no check: Charlie Kirk, Mike Pompeo, Robert Tsao
(曹興誠), Lee Teng-hui (李登輝).

**What to do with the answer.** Put the spelling in `slug:` in that event's
`event.yaml`, run `node scripts/generate-slugs.mjs --write`, then
`npm run coverage`, and commit. Do it before launch: once a URL is public,
changing it needs a redirect.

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
