# Migration report

Generated from 21 legacy files.

**Events written: 54**

## Per-source counts

- `legacy/Domestic.html` → 5 events (zh-tw)
- `legacy/DomesticEN.html` → 4 events (en)
- `legacy/DomesticJP.html` → 3 events (ja)
- `legacy/International.html` → 3 events (zh-tw)
- `legacy/InternationalEN.html` → 2 events (en)
- `legacy/InternationalJP.html` → 2 events (ja)
- `legacy/Domestic2018.html` → 1 events (zh-tw)
- `legacy/Domestic2019.html` → 4 events (zh-tw)
- `legacy/Domestic2020.html` → 6 events (zh-tw)
- `legacy/Domestic2021.html` → 3 events (zh-tw)
- `legacy/Domestic2022.html` → 5 events (zh-tw)
- `legacy/Domestic2023.html` → 5 events (zh-tw)
- `legacy/Domestic2024.html` → 6 events (zh-tw)
- `legacy/Domestic2025.html` → 7 events (zh-tw)
- `legacy/International2019.html` → 1 events (zh-tw)
- `legacy/International2020.html` → 1 events (zh-tw)
- `legacy/International2021.html` → 4 events (zh-tw)
- `legacy/International2022.html` → 1 events (zh-tw)
- `legacy/International2023.html` → 1 events (zh-tw)
- `legacy/International2024.html` → 2 events (zh-tw)
- `legacy/International2020JP.html` → 1 events (ja)

## Legacy id aliases

- `#20230413` → `20230701`
- `#20230803` → `20230801`
- `#20230829` → `20230824`
- `#2026041113` → `20260411-2`
- `#20251018-2` → `20251018`
- `#20251018-1` → `20251018-2`

## Translations that could not be matched to a Chinese event

_None._

## Events whose duplicate copies disagreed

- `20250106` — the desktop and mobile copies differ; the first was kept. Check it.
- `20200711` — the desktop and mobile copies differ; the first was kept. Check it.
- `20210105` — the desktop and mobile copies differ; the first was kept. Check it.
- `20220302` — the desktop and mobile copies differ; the first was kept. Check it.
- `20230701` — the desktop and mobile copies differ; the first was kept. Check it.
- `20191214` — the desktop and mobile copies differ; the first was kept. Check it.
- `20210625` — the desktop and mobile copies differ; the first was kept. Check it.
- `20220127` — the desktop and mobile copies differ; the first was kept. Check it.
- `20240712` — the desktop and mobile copies differ; the first was kept. Check it.

---

## Repository size (acceptance criterion 7: under 400 MB)

Measured 2026-08-14, at commit `1ebd6d8`.

| | |
|---|---|
| Tracked working tree | 164 MB across 1,418 files |
| `.git` | 163 MB |
| GitHub's own measure of the repository | **158 MB** |
| `src/images/` | 161 MB, 1,088 derivatives |
| `legacy/` snapshot | 1.6 MB |
| `dist/` (build output, untracked) | 184 MB |

Comfortably inside the 400 MB criterion and far below the 1 GB GitHub Pages
soft limit. Nearly all of it is `src/images/`: 1,088 web-sized derivatives at a
1600 px longest edge, the largest being 588 KB. Full-resolution originals stay
on S3 and are reachable from any rendered gallery through the `data-archive`
attribute.

The headroom matters because it is what makes the daily-news decision
reversible. Migrating those 2,088 day pages and their images in full — rejected
as decision 16 — would have been the one change capable of pushing this past
the limit.

### After the 16 publication PDFs were copied in (Task 2)

Measured 2026-09-21. Decision 18 says the old origin is shut down at launch, so
the PDFs the About page linked there are now files in this repository.

| | Before | After |
|---|---|---|
| Tracked working tree | 161 MiB, 1,430 files | 237 MiB, 1,446 files |
| `src/assets/publications/` | — | 75.7 MiB, 16 files |
| `.git` | 164 MB | 164 MB before the commit |

Still inside the 400 MB criterion, with about 160 MB of room left.
