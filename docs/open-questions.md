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
