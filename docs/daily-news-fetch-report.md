# 十分鐘知天下 — day page fetch report

> Written by `scripts/fetch-daily-news.mjs` (`npm run daily-news:fetch`).
> Do not edit by hand.

The script read 2225 URLs from `src/content/daily-news/archive.yaml` and saved each page it could
get to `legacy/daily/{YYYY}/{YYYYMMDD}.html`.

## Counts

| | Count |
|---|---|
| URLs in `archive.yaml` | 2225 |
| Pages saved | 2224 |
| URLs that failed | 1 |
| Saved + failed | 2225 |

Total size on disk: **38.2 MB** of HTML. `du -sh legacy/daily` reports a larger
number because it counts whole filesystem blocks, and these files are small.

## Pages per year

| Year | Pages saved |
|---|---|
| 2020 | 49 |
| 2021 | 356 |
| 2022 | 365 |
| 2023 | 365 |
| 2024 | 366 |
| 2025 | 364 |
| 2026 | 359 |

## Pages the old site no longer serves

Each row is a day listed in the index whose page did not come back with a
usable 200 response. These are gaps in the old site itself, not gaps made
here. Task 11 lists them as the allowed exceptions in the coverage test.

| Date | URL | HTTP status | Note |
|---|---|---|---|
| 2025-10-29 | `https://www.fratwn.org/20251029.html` | 200 | too small (140 bytes) |
