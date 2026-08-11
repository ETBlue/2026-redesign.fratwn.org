# fratwn.org Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 40 hand-maintained HTML files at www.fratwn.org with an Astro static site generated from structured content — same content, three locales, all years 2018–2026, responsive without JavaScript.

**Architecture:** Content lives as one directory per event under `src/content/events/`, holding language-neutral facts in `event.yaml` and per-locale prose in `zh-tw.md` / `ja.md` / `en.md`. Two Astro content collections load these and are joined by id. Pure TypeScript modules (locale formatting, translation resolution, year navigation) are unit-tested with Vitest; Astro components consume them. A one-shot migration script converts the legacy HTML into content files; a one-shot image script converts S3 originals into committed web-sized derivatives.

**Tech Stack:** Astro 7.2.0, Node ≥ 22.12.0, TypeScript, Vitest, Zod (via `astro:content`), sharp (via `astro:assets`), GitHub Actions → GitHub Pages.

**Spec:** [`../specs/2026-08-11-fratwn-rewrite-design.md`](../specs/2026-08-11-fratwn-rewrite-design.md). **Decisions:** [`../../decisions.md`](../../decisions.md). **Audit:** [`../../legacy-site-audit.md`](../../legacy-site-audit.md).

## Global Constraints

- Node **≥ 22.12.0**. Odd-numbered Node releases are unsupported by Astro 7.
- Locales are exactly `zh-tw`, `ja`, `en`. Default `zh-tw`. Folder names must match these strings exactly — Astro i18n routing is folder-driven.
- **Zero JavaScript shipped to the browser** on every page except the legacy redirect stubs (§7 of spec) and the root redirect, which uses `<meta http-equiv="refresh">`, not script.
- **No image may live in `public/`.** `public/` assets receive neither the base-path prefix nor optimisation, and 404 on a project subpath.
- **Every internal link goes through `getRelativeLocaleUrl()`** from `astro:i18n`, or `import.meta.env.BASE_URL`. Astro does not auto-prefix `<a href>`. Verified: with `base: '/fratwn'`, `getRelativeLocaleUrl('zh-tw','events/20251211/')` returns `/fratwn/zh-tw/events/20251211/`.
- **Never construct a `Date` from a date-only string and format it in local time.** Verified: `new Date('2025-12-11').toLocaleDateString('en-CA', {timeZone:'America/New_York'})` yields `2025-12-10`. All event dates are stored as `YYYY-MM-DD` strings and formatted via `Date.UTC(...)` with `timeZone: 'UTC'`.
- `image.responsiveStyles` defaults to `false` and must be set explicitly.
- `image.breakpoints` is `[640, 960, 1280, 1600]` — trimmed from the default eight to halve derivative count and cold-build time.
- Commit after every task. Conventional Commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`).

---

## File Structure

| Path | Responsibility |
|---|---|
| `astro.config.mjs` | site, base, i18n, image config |
| `src/content.config.ts` | collection definitions; imports schemas from `src/content/schema.ts` |
| `src/content/schema.ts` | Zod schemas, exported standalone so they are unit-testable without the Astro runtime |
| `src/lib/locale.ts` | locale constants, date formatting, alternate-URL set |
| `src/lib/translation.ts` | three-state prose resolution (native / ai / fallback) |
| `src/lib/year-nav.ts` | the eight-slot / 更早 model |
| `src/lib/legacy-map.ts` | legacy path → new URL table, and legacy anchor → event slug table |
| `src/components/` | `SiteHeader`, `SiteFooter`, `LangSwitcher`, `EventCard`, `YearNav`, `Hero`, `Gallery`, `TranslationNotice`, `ExternalIcon`, `SeoHead` |
| `src/layouts/BaseLayout.astro` | `<html lang>`, head, skip link, header, footer |
| `src/pages/` | routes (see spec §6.2) |
| `src/styles/tokens.css` | the palette and type stacks from spec §9.1 |
| `scripts/prepare-images.mjs` | S3 originals → committed derivatives |
| `scripts/migrate-legacy.mjs` | legacy HTML → content files + reconciliation report |
| `tests/` | Vitest unit tests mirroring `src/lib/` |

---

## Task 1: Repository, scaffold, and a green build

**Files:**
- Create: `.gitignore`, `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `src/pages/index.astro`
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: a working `npm run build`, `npm test`, and a git repository. Every later task assumes `astro.config.mjs` exports `base: '/fratwn'` and the three locales.

- [ ] **Step 1: Initialise the repository**

The working directory `/Users/etblue/Code/GitHub/fratwn` is **not yet a git repo**. It already contains `legacy/` and `docs/`, which must be preserved.

```bash
cd /Users/etblue/Code/GitHub/fratwn
git init -b main
```

- [ ] **Step 2: Write `.gitignore`**

```gitignore
node_modules/
dist/
.astro/
.superpowers/
.DS_Store
*.log
```

`.superpowers/` holds brainstorming mockups and must never be committed.

- [ ] **Step 3: Write `package.json`**

```json
{
  "name": "fratwn",
  "type": "module",
  "version": "0.1.0",
  "engines": { "node": ">=22.12.0" },
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview",
    "test": "vitest run",
    "test:tz": "TZ=America/New_York vitest run && TZ=Asia/Tokyo vitest run"
  },
  "dependencies": { "astro": "^7.2.0" },
  "devDependencies": { "vitest": "^3.0.0", "linkedom": "^0.18.0" }
}
```

`linkedom` is the HTML parser used by the migration script in Task 14. `test:tz` runs the suite twice, once **west** of UTC and once **east**, because the two halves of the date guard fail in opposite directions. Dropping `timeZone: 'UTC'` shows up west of UTC; dropping `Date.UTC(...)` shows up only **east** of UTC, since local midnight then lands on the previous UTC day. A single western zone would leave half the guard untested — and CI, which usually defaults to UTC, would catch neither.

- [ ] **Step 4: Write `astro.config.mjs`**

```js
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://etblue.github.io',
  base: '/fratwn',
  trailingSlash: 'always',
  i18n: {
    defaultLocale: 'zh-tw',
    locales: ['zh-tw', 'ja', 'en'],
    routing: { prefixDefaultLocale: true },
  },
  image: {
    responsiveStyles: true,
    breakpoints: [640, 960, 1280, 1600],
  },
});
```

`site` and `base` are placeholders for the preview deployment and change when a custom domain is configured; nothing else in the codebase hardcodes them.

- [ ] **Step 5: Write `tsconfig.json`**

```json
{
  "extends": "astro/tsconfigs/strict",
  "compilerOptions": { "resolveJsonModule": true },
  "include": [".astro/types.d.ts", "src/**/*", "tests/**/*", "scripts/**/*"],
  "exclude": ["dist", "legacy"]
}
```

`legacy/` must be excluded or TypeScript will try to process the snapshot.

- [ ] **Step 6: Write `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
```

- [ ] **Step 7: Write the failing smoke test**

```ts
// tests/smoke.test.ts
import { describe, it, expect } from 'vitest';
import { LOCALES, DEFAULT_LOCALE } from '../src/lib/locale';

describe('project constants', () => {
  it('declares exactly the three approved locales in order', () => {
    expect(LOCALES).toEqual(['zh-tw', 'ja', 'en']);
  });

  it('defaults to Traditional Chinese', () => {
    expect(DEFAULT_LOCALE).toBe('zh-tw');
  });
});
```

- [ ] **Step 8: Run the test and confirm it fails**

Run: `npm install && npm test`
Expected: FAIL — `Failed to resolve import "../src/lib/locale"`.

- [ ] **Step 9: Create the minimal module to pass**

```ts
// src/lib/locale.ts
export const LOCALES = ['zh-tw', 'ja', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'zh-tw';
```

- [ ] **Step 10: Create a placeholder home page**

```astro
---
// src/pages/index.astro
---
<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><title>福和會</title></head>
<body><p>建置中</p></body></html>
```

This is replaced in Task 12 by the root redirect. It exists now only so `astro build` has a route.

- [ ] **Step 11: Verify both test and build pass**

Run: `npm test && npm run build`
Expected: tests PASS; build completes and `dist/index.html` exists.

- [ ] **Step 12: Commit**

```bash
git add -A
git commit -m "chore: scaffold Astro project with i18n, image config, and Vitest"
```

---

## Task 2: Content schema and fixtures

**Files:**
- Create: `src/content/schema.ts`, `src/content.config.ts`
- Create: `src/content/events/20260502/event.yaml`, `src/content/events/20260502/zh-tw.md`, `src/content/events/20260502/en.md`
- Create: `src/content/events/20260117/event.yaml`, `src/content/events/20260117/zh-tw.md`
- Test: `tests/schema.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `eventSchema` and `proseSchema` (Zod objects); collections named `events` (id = `20260502`) and `eventProse` (id = `20260502/zh-tw`). Later tasks call `getCollection('events')` and `getCollection('eventProse')` and rely on exactly these id shapes.

The two-collection split joined by id prefix was verified against a real Astro 7.2.0 build: `glob()` parses `.yaml`, and `generateId` produces the ids above.

The second fixture (`20260117`) deliberately has **no `en.md`**, so the fallback path in Task 4 has something to exercise.

- [ ] **Step 1: Write the failing schema test**

```ts
// tests/schema.test.ts
import { describe, it, expect } from 'vitest';
import { eventSchema, proseSchema } from '../src/content/schema';

const valid = {
  date: '2026-05-02',
  section: 'domestic',
  gallery: ['20260502_01.jpg', '20260502_02.jpg'],
  links: [{ url: 'https://example.com/a', source: '自由時報' }],
};

describe('eventSchema', () => {
  it('accepts a well-formed event', () => {
    expect(eventSchema.parse(valid)).toMatchObject({ date: '2026-05-02' });
  });

  it('defaults hero to the first gallery image', () => {
    expect(eventSchema.parse(valid).hero).toBe('20260502_01.jpg');
  });

  it('defaults links to an empty array', () => {
    const { links, ...noLinks } = valid;
    expect(eventSchema.parse(noLinks).links).toEqual([]);
  });

  it('rejects a date that is not YYYY-MM-DD', () => {
    expect(() => eventSchema.parse({ ...valid, date: '2026/05/02' })).toThrow();
  });

  it('rejects a Date object, so no timezone coercion can occur', () => {
    expect(() => eventSchema.parse({ ...valid, date: new Date() })).toThrow();
  });

  it('accepts an optional dateEnd for a multi-day event', () => {
    expect(eventSchema.parse({ ...valid, dateEnd: '2026-05-04' }).dateEnd).toBe('2026-05-04');
  });

  it('leaves dateEnd undefined for a single-day event', () => {
    expect(eventSchema.parse(valid).dateEnd).toBeUndefined();
  });

  it('rejects a dateEnd before date', () => {
    expect(() => eventSchema.parse({ ...valid, dateEnd: '2026-05-01' })).toThrow();
  });

  it('rejects a dateEnd equal to date, which should simply be omitted', () => {
    expect(() => eventSchema.parse({ ...valid, dateEnd: '2026-05-02' })).toThrow();
  });

  it('rejects an unknown section', () => {
    expect(() => eventSchema.parse({ ...valid, section: 'about' })).toThrow();
  });

  it('rejects an empty gallery', () => {
    expect(() => eventSchema.parse({ ...valid, gallery: [] })).toThrow();
  });

  it('rejects a relative report link', () => {
    expect(() =>
      eventSchema.parse({ ...valid, links: [{ url: '/local', source: 'x' }] })
    ).toThrow();
  });
});

describe('proseSchema', () => {
  it('defaults translation to human', () => {
    expect(proseSchema.parse({ title: '福和會七週年年會' }).translation).toBe('human');
  });

  it('accepts the ai state', () => {
    expect(proseSchema.parse({ title: 'x', translation: 'ai' }).translation).toBe('ai');
  });

  it('rejects an unknown translation state', () => {
    expect(() => proseSchema.parse({ title: 'x', translation: 'machine' })).toThrow();
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- tests/schema.test.ts`
Expected: FAIL — cannot resolve `../src/content/schema`.

- [ ] **Step 3: Write the schemas**

Schemas live in their own module, importing `z` from `zod` rather than `astro:content`, so Vitest can load them without the Astro runtime. Astro re-exports the same Zod.

```ts
// src/content/schema.ts
import { z } from 'zod';

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const eventSchema = z
  .object({
    date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD'),
    dateEnd: z.string().regex(ISO_DATE, 'dateEnd must be YYYY-MM-DD').optional(),
    section: z.enum(['domestic', 'international']),
    gallery: z.array(z.string()).min(1, 'an event needs at least one image'),
    hero: z.string().optional(),
    links: z
      .array(z.object({ url: z.string().url(), source: z.string().min(1) }))
      .default([]),
  })
  // ISO date strings sort lexicographically, so this needs no Date parsing.
  .refine((e) => !e.dateEnd || e.dateEnd > e.date, {
    message: 'dateEnd must be strictly after date; omit it for a single-day event',
    path: ['dateEnd'],
  })
  .transform((e) => ({ ...e, hero: e.hero ?? e.gallery[0] }));

export const proseSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
  summary: z.string().optional(),
  translation: z.enum(['human', 'ai']).default('human'),
});

export type EventData = z.infer<typeof eventSchema>;
export type ProseData = z.infer<typeof proseSchema>;
```

`date` is a **string**, never coerced to `Date`. This is the guard against the timezone bug in Global Constraints: a `Date` built from `2025-12-11` renders as December 10 anywhere west of UTC, which would silently misdate events on a developer machine while looking correct on the UTC CI runner.

Add `zod` to dependencies:

```bash
npm install zod
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npm test -- tests/schema.test.ts`
Expected: PASS, 15 tests.

- [ ] **Step 5: Wire the collections**

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { eventSchema, proseSchema } from './content/schema';

const events = defineCollection({
  loader: glob({
    pattern: '**/event.yaml',
    base: './src/content/events',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: eventSchema,
});

const eventProse = defineCollection({
  loader: glob({
    pattern: '**/{zh-tw,ja,en}.md',
    base: './src/content/events',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: proseSchema,
});

export const collections = { events, eventProse };
```

- [ ] **Step 6: Add the two fixture events**

```yaml
# src/content/events/20260502/event.yaml
date: "2026-05-02"
section: domestic
gallery:
  - 20260502_01.jpg
  - 20260502_02.jpg
  - 20260502_03.jpg
links:
  - url: https://www.facebook.com/share/v/1CmAadbwEj/
    source: 直播連結·上
  - url: https://vigormedia.tw/
    source: 銳傳媒報導
```

```markdown
<!-- src/content/events/20260502/zh-tw.md -->
---
title: 數位平台反詐欺治理國是論壇
summary: 福和會於台大公衛學院舉辦論壇,邀集產官學界人士討論網路詐騙現況與防詐應用。
translation: human
---

福和會02日於台大公衛學院舉辦「2026數位平台反詐欺治理國是論壇」,邀集產官學界人士,針對網路詐騙現況、受害者救援,以及人工智慧在詐騙與防詐中的應用進行深入討論。
```

```markdown
<!-- src/content/events/20260502/en.md -->
---
title: National Forum on Anti-Fraud Governance for Digital Platforms
summary: FRA convened government, industry and academic participants to discuss online fraud and AI-assisted prevention.
translation: human
---

FRA held the 2026 National Forum on Anti-Fraud Governance for Digital Platforms at the NTU College of Public Health.
```

```yaml
# src/content/events/20260117/event.yaml
date: "2026-01-17"
section: domestic
gallery:
  - 20260117_01.jpg
```

```markdown
<!-- src/content/events/20260117/zh-tw.md -->
---
title: 福和會左右大論壇 第三場
translation: human
---

第三場論壇於台北舉行。
```

- [ ] **Step 7: Verify the build loads both collections**

Run: `npm run build`
Expected: build succeeds. Then break a fixture deliberately — change `20260117`'s `date` to `2026/01/17` — and confirm `npm run build` **fails** with a Zod message naming that entry. Restore the correct value afterwards.

This step is the point of the schema: a malformed entry must stop the build rather than ship.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add event content collections with validated schema and fixtures"
```

---

## Task 3: Locale utilities

**Files:**
- Modify: `src/lib/locale.ts`
- Test: `tests/locale.test.ts`

**Interfaces:**
- Consumes: `LOCALES`, `Locale`, `DEFAULT_LOCALE` from Task 1.
- Produces:
  - `formatEventDate(iso: string, locale: Locale): string`
  - `formatEventDateRange(start: string, end: string | undefined, locale: Locale): string`
  - `htmlLang(locale: Locale): string` → `zh-Hant` | `ja` | `en`
  - `localeLabel(locale: Locale): string` → `繁中` | `日本語` | `EN`
  - `alternates(path: string): Array<{ locale: Locale; hreflang: string; path: string }>` where `path` is locale-relative, e.g. `events/20260502/`

- [ ] **Step 1: Write the failing test**

```ts
// tests/locale.test.ts
import { describe, it, expect } from 'vitest';
import { formatEventDate, htmlLang, localeLabel, alternates } from '../src/lib/locale';

describe('formatEventDate', () => {
  it('formats Traditional Chinese', () => {
    expect(formatEventDate('2026-05-02', 'zh-tw')).toBe('2026年5月2日');
  });

  it('formats Japanese', () => {
    expect(formatEventDate('2026-05-02', 'ja')).toBe('2026年5月2日');
  });

  it('formats English', () => {
    expect(formatEventDate('2026-05-02', 'en')).toBe('2 May 2026');
  });

  // The regression guard. Run under `npm run test:tz` (TZ=America/New_York)
  // this must still say the 2nd, not the 1st.
  it('does not shift the day in a timezone west of UTC', () => {
    expect(formatEventDate('2026-05-02', 'en')).toBe('2 May 2026');
    expect(formatEventDate('2026-01-01', 'en')).toBe('1 January 2026');
  });
});

describe('formatEventDateRange', () => {
  it('renders a single date when there is no end', () => {
    expect(formatEventDateRange('2026-05-02', undefined, 'zh-tw')).toBe('2026年5月2日');
    expect(formatEventDateRange('2026-05-02', undefined, 'en')).toBe('2 May 2026');
  });

  it('elides the repeated year and month in Chinese', () => {
    expect(formatEventDateRange('2026-04-11', '2026-04-13', 'zh-tw')).toBe('2026年4月11日–13日');
  });

  it('elides only the year when the months differ, in Chinese', () => {
    expect(formatEventDateRange('2019-02-27', '2019-03-02', 'zh-tw')).toBe('2019年2月27日–3月2日');
  });

  it('writes both years in full when the range crosses a year, in Chinese', () => {
    expect(formatEventDateRange('2019-12-30', '2020-01-02', 'zh-tw')).toBe(
      '2019年12月30日–2020年1月2日',
    );
  });

  it('uses the same en dash for Japanese, not ICU default ～', () => {
    expect(formatEventDateRange('2026-04-11', '2026-04-13', 'ja')).toBe('2026年4月11日–13日');
  });

  it('uses U+2013 EN DASH, not a hyphen or an em dash', () => {
    const out = formatEventDateRange('2026-04-11', '2026-04-13', 'zh-tw');
    expect(out).toContain('–');
    expect(out).not.toContain('-');
    expect(out).not.toContain('—');
  });

  // ICU wraps the en dash in U+2009 THIN SPACE when both sides are multi-token
  // ("27 February[U+2009]–[U+2009]2 March 2019") but uses a bare dash when only the
  // day differs ("11–13 April 2026"). That is correct typography and it ships as-is;
  // the tests normalise it so a future CLDR update cannot fail the suite over
  // invisible whitespace. Verified against Node 22.17.1.
  const norm = (s: string) => s.replace(/[\u2009\u202f]/g, ' ');

  it('delegates English to Intl, which elides correctly', () => {
    expect(norm(formatEventDateRange('2026-04-11', '2026-04-13', 'en'))).toBe('11–13 April 2026');
    expect(norm(formatEventDateRange('2019-02-27', '2019-03-02', 'en'))).toBe(
      '27 February – 2 March 2019',
    );
    expect(norm(formatEventDateRange('2019-12-30', '2020-01-02', 'en'))).toBe(
      '30 December 2019 – 2 January 2020',
    );
  });

  it('does not shift the day at a year boundary west of UTC', () => {
    expect(norm(formatEventDateRange('2026-01-01', '2026-01-03', 'en'))).toBe('1–3 January 2026');
  });
});

describe('htmlLang', () => {
  it('maps zh-tw to the script subtag Chrome and Safari expect', () => {
    expect(htmlLang('zh-tw')).toBe('zh-Hant');
  });
  it('passes through ja and en', () => {
    expect(htmlLang('ja')).toBe('ja');
    expect(htmlLang('en')).toBe('en');
  });
});

describe('localeLabel', () => {
  it('labels each locale in its own language', () => {
    expect(localeLabel('zh-tw')).toBe('繁中');
    expect(localeLabel('ja')).toBe('日本語');
    expect(localeLabel('en')).toBe('EN');
  });
});

describe('alternates', () => {
  it('returns one entry per locale plus x-default', () => {
    const alts = alternates('events/20260502/');
    expect(alts.map((a) => a.hreflang)).toEqual(['zh-Hant-TW', 'ja', 'en', 'x-default']);
  });

  it('points x-default at the default locale', () => {
    const alts = alternates('events/20260502/');
    const xd = alts.find((a) => a.hreflang === 'x-default')!;
    expect(xd.locale).toBe('zh-tw');
  });

  it('preserves the locale-relative path', () => {
    expect(alternates('about/')[0].path).toBe('about/');
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- tests/locale.test.ts`
Expected: FAIL — `formatEventDate` is not exported.

- [ ] **Step 3: Implement**

```ts
// src/lib/locale.ts
export const LOCALES = ['zh-tw', 'ja', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'zh-tw';

const INTL_LOCALE: Record<Locale, string> = {
  'zh-tw': 'zh-TW',
  ja: 'ja-JP',
  en: 'en-GB',
};

const HTML_LANG: Record<Locale, string> = {
  'zh-tw': 'zh-Hant',
  ja: 'ja',
  en: 'en',
};

const HREFLANG: Record<Locale, string> = {
  'zh-tw': 'zh-Hant-TW',
  ja: 'ja',
  en: 'en',
};

const LABEL: Record<Locale, string> = {
  'zh-tw': '繁中',
  ja: '日本語',
  en: 'EN',
};

/**
 * Format a YYYY-MM-DD string for display.
 *
 * The date is reconstructed with Date.UTC and formatted with timeZone:'UTC'.
 * Both halves are required: `new Date('2026-05-02')` is midnight UTC, and
 * formatting that in any timezone west of UTC yields the previous day.
 */
export function formatEventDate(iso: string, locale: Locale): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(y, m - 1, d));
}

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, ms: Date.UTC(y, m - 1, d) };
};

/**
 * U+2013 EN DASH, in all three locales.
 *
 * ICU's own defaults would be 至 for Chinese and ～ for Japanese, but an en dash
 * is what English already gets from Intl, so this keeps one range mark across the
 * whole site. No spaces around it: CJK typography does not space punctuation, and
 * the glyph is wide enough to read without help.
 */
const RANGE_DASH = '–';

/**
 * Render a date, or a date range for a multi-day event.
 *
 * English delegates to Intl.formatRange, which elides repeated parts correctly
 * ("11–13 April 2026", "27 February – 2 March 2019").
 *
 * Chinese and Japanese are assembled by hand because ICU drops the 年月日 form for
 * ranges and emits "2026/4/11至2026/4/13" — jarring beside the single-date form
 * "2026年5月2日" on the same listing. CJK date order is perfectly regular, so
 * hand-assembly is safe here in a way it would not be for English month names.
 */
export function formatEventDateRange(
  start: string,
  end: string | undefined,
  locale: Locale,
): string {
  if (!end || end === start) return formatEventDate(start, locale);

  if (locale === 'en') {
    return new Intl.DateTimeFormat(INTL_LOCALE.en, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).formatRange(utc(start).ms, utc(end).ms);
  }

  const a = utc(start);
  const b = utc(end);
  const head = `${a.y}年${a.m}月${a.d}日`;

  if (a.y === b.y && a.m === b.m) return `${head}${RANGE_DASH}${b.d}日`;
  if (a.y === b.y) return `${head}${RANGE_DASH}${b.m}月${b.d}日`;
  return `${head}${RANGE_DASH}${b.y}年${b.m}月${b.d}日`;
}

export function htmlLang(locale: Locale): string {
  return HTML_LANG[locale];
}

export function localeLabel(locale: Locale): string {
  return LABEL[locale];
}

export function alternates(path: string) {
  const perLocale = LOCALES.map((locale) => ({
    locale,
    hreflang: HREFLANG[locale],
    path,
  }));
  return [...perLocale, { locale: DEFAULT_LOCALE, hreflang: 'x-default', path }];
}
```

- [ ] **Step 4: Run both test modes**

Run: `npm test -- tests/locale.test.ts`
Expected: PASS.

Run: `npm run test:tz`
Expected: PASS — identical results under `TZ=America/New_York`. If the timezone test fails here, `Date.UTC` or `timeZone:'UTC'` has been dropped.

If the Chinese or Japanese output differs from the expected string on this Node build, adjust the **expected value in the test** to what ICU actually produces and note it — do not add manual string assembly. The assertion that matters is the timezone one.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add locale utilities with timezone-safe date formatting"
```

---

## Task 4: Translation resolution

**Files:**
- Create: `src/lib/translation.ts`
- Test: `tests/translation.test.ts`

**Interfaces:**
- Consumes: `Locale`, `DEFAULT_LOCALE` from Task 3.
- Produces:
```ts
export type ProseState = 'native' | 'ai' | 'fallback';
export interface ResolvedProse {
  state: ProseState;
  locale: Locale;   // the locale the prose is actually written in
  lang: string;     // html lang attribute for the prose block
  entryId: string;  // e.g. "20260502/zh-tw"
}
export function resolveProse(
  eventId: string,
  requested: Locale,
  availableIds: ReadonlySet<string>,
  translationOf: (entryId: string) => 'human' | 'ai' | undefined,
): ResolvedProse
```
Tasks 7, 8 and 9 call `resolveProse` and branch on `state`.

- [ ] **Step 1: Write the failing test**

```ts
// tests/translation.test.ts
import { describe, it, expect } from 'vitest';
import { resolveProse } from '../src/lib/translation';

const ids = new Set(['20260502/zh-tw', '20260502/en', '20260117/zh-tw', '20260117/ja']);
const translation = (id: string) => (id === '20260502/en' ? 'ai' as const : 'human' as const);

describe('resolveProse', () => {
  it('returns native prose when a human translation exists', () => {
    expect(resolveProse('20260117', 'ja', ids, translation)).toEqual({
      state: 'native', locale: 'ja', lang: 'ja', entryId: '20260117/ja',
    });
  });

  it('flags an AI translation so the notice renders', () => {
    expect(resolveProse('20260502', 'en', ids, translation)).toEqual({
      state: 'ai', locale: 'en', lang: 'en', entryId: '20260502/en',
    });
  });

  it('falls back to Chinese prose when the locale file is absent', () => {
    expect(resolveProse('20260117', 'en', ids, translation)).toEqual({
      state: 'fallback', locale: 'zh-tw', lang: 'zh-Hant', entryId: '20260117/zh-tw',
    });
  });

  it('marks Chinese itself as native, never as a fallback', () => {
    expect(resolveProse('20260502', 'zh-tw', ids, translation).state).toBe('native');
  });

  it('throws when even the Chinese source is missing, so the build fails loudly', () => {
    expect(() => resolveProse('19990101', 'en', ids, translation)).toThrow(
      /no zh-tw prose/i,
    );
  });
});
```

The last case matters: the schema in Task 2 cannot express "every event directory must contain `zh-tw.md`", so this is where that invariant is enforced. A silent empty page would be worse than a failed build.

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- tests/translation.test.ts`
Expected: FAIL — cannot resolve `../src/lib/translation`.

- [ ] **Step 3: Implement**

```ts
// src/lib/translation.ts
import { DEFAULT_LOCALE, htmlLang, type Locale } from './locale';

export type ProseState = 'native' | 'ai' | 'fallback';

export interface ResolvedProse {
  state: ProseState;
  locale: Locale;
  lang: string;
  entryId: string;
}

export function resolveProse(
  eventId: string,
  requested: Locale,
  availableIds: ReadonlySet<string>,
  translationOf: (entryId: string) => 'human' | 'ai' | undefined,
): ResolvedProse {
  const wanted = `${eventId}/${requested}`;

  if (availableIds.has(wanted)) {
    const kind = translationOf(wanted) ?? 'human';
    return {
      state: kind === 'ai' ? 'ai' : 'native',
      locale: requested,
      lang: htmlLang(requested),
      entryId: wanted,
    };
  }

  const fallback = `${eventId}/${DEFAULT_LOCALE}`;
  if (!availableIds.has(fallback)) {
    throw new Error(
      `Event "${eventId}" has no zh-tw prose. Every event must have zh-tw.md; ` +
        `it is the source every other locale falls back to.`,
    );
  }

  return {
    state: 'fallback',
    locale: DEFAULT_LOCALE,
    lang: htmlLang(DEFAULT_LOCALE),
    entryId: fallback,
  };
}
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npm test -- tests/translation.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: resolve per-locale prose across native, ai, and fallback states"
```

---

## Task 5: Year navigation model

**Files:**
- Create: `src/lib/year-nav.ts`
- Test: `tests/year-nav.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
```ts
export interface YearEntry { key: string; label: string; count: number; }
export interface YearNav {
  tabs: Array<YearEntry & { current: boolean }>;
  collapsed: Array<YearEntry & { current: boolean }>;
}
export function buildYearNav(
  years: ReadonlyArray<{ year: number; count: number }>,   // descending by year
  opts: { currentKey: string; recentLabel: string; maxSlots?: number },
): YearNav
```
Task 8 renders `tabs` as the desktop row (appending 更早 when `collapsed` is non-empty) and `[...tabs, ...collapsed]` as the mobile dropdown.

**The rule, exactly:** at most `maxSlots` (default 8) slots, counting the 最新 entry **and** counting the 更早 control. So when collapsing is needed, the row is 最新 + six years + 更早. With eight or fewer entries in total, everything shows and there is no 更早.

- [ ] **Step 1: Write the failing test**

```ts
// tests/year-nav.test.ts
import { describe, it, expect } from 'vitest';
import { buildYearNav } from '../src/lib/year-nav';

// The real 國內活動 shape from the audit: newest year plus eight archives.
const domestic = [
  { year: 2026, count: 5 }, { year: 2025, count: 14 }, { year: 2024, count: 11 },
  { year: 2023, count: 12 }, { year: 2022, count: 10 }, { year: 2021, count: 6 },
  { year: 2020, count: 12 }, { year: 2019, count: 8 }, { year: 2018, count: 2 },
];

const opts = { currentKey: 'recent', recentLabel: '最新' };

describe('buildYearNav', () => {
  it('labels the newest year 最新 and keys it "recent"', () => {
    const nav = buildYearNav(domestic, opts);
    expect(nav.tabs[0]).toMatchObject({ key: 'recent', label: '最新', count: 5, current: true });
  });

  it('shows 最新 plus six years when collapsing is needed', () => {
    const nav = buildYearNav(domestic, opts);
    expect(nav.tabs.map((t) => t.label)).toEqual(
      ['最新', '2025', '2024', '2023', '2022', '2021', '2020'],
    );
  });

  it('collapses the remainder, oldest last', () => {
    const nav = buildYearNav(domestic, opts);
    expect(nav.collapsed.map((c) => c.label)).toEqual(['2019', '2018']);
  });

  it('leaves seven tabs so the 更早 control is the eighth slot', () => {
    expect(buildYearNav(domestic, opts).tabs).toHaveLength(7);
  });

  it('shows everything and collapses nothing at exactly eight entries', () => {
    const nav = buildYearNav(domestic.slice(0, 8), opts);
    expect(nav.tabs).toHaveLength(8);
    expect(nav.collapsed).toEqual([]);
  });

  it('shows everything below eight entries', () => {
    const nav = buildYearNav(domestic.slice(0, 3), opts);
    expect(nav.tabs.map((t) => t.label)).toEqual(['最新', '2025', '2024']);
    expect(nav.collapsed).toEqual([]);
  });

  it('marks the current year inside the collapsed set', () => {
    const nav = buildYearNav(domestic, { ...opts, currentKey: '2018' });
    expect(nav.tabs.some((t) => t.current)).toBe(false);
    expect(nav.collapsed.find((c) => c.key === '2018')!.current).toBe(true);
  });

  it('keys archive years by their number', () => {
    expect(buildYearNav(domestic, opts).tabs[1].key).toBe('2025');
  });

  it('handles a section with a single year', () => {
    const nav = buildYearNav([{ year: 2026, count: 3 }], opts);
    expect(nav.tabs).toEqual([{ key: 'recent', label: '最新', count: 3, current: true }]);
    expect(nav.collapsed).toEqual([]);
  });

  it('returns empty navigation for an empty section', () => {
    expect(buildYearNav([], opts)).toEqual({ tabs: [], collapsed: [] });
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- tests/year-nav.test.ts`
Expected: FAIL — cannot resolve `../src/lib/year-nav`.

- [ ] **Step 3: Implement**

```ts
// src/lib/year-nav.ts
export interface YearEntry {
  key: string;
  label: string;
  count: number;
}

export interface YearNav {
  tabs: Array<YearEntry & { current: boolean }>;
  collapsed: Array<YearEntry & { current: boolean }>;
}

export function buildYearNav(
  years: ReadonlyArray<{ year: number; count: number }>,
  opts: { currentKey: string; recentLabel: string; maxSlots?: number },
): YearNav {
  const maxSlots = opts.maxSlots ?? 8;
  if (years.length === 0) return { tabs: [], collapsed: [] };

  const entries = years.map((y, i) => {
    const key = i === 0 ? 'recent' : String(y.year);
    return {
      key,
      label: i === 0 ? opts.recentLabel : String(y.year),
      count: y.count,
      current: key === opts.currentKey,
    };
  });

  // No collapsing needed: every entry gets its own slot.
  if (entries.length <= maxSlots) {
    return { tabs: entries, collapsed: [] };
  }

  // 更早 occupies one slot, so only maxSlots - 1 entries stay visible.
  return {
    tabs: entries.slice(0, maxSlots - 1),
    collapsed: entries.slice(maxSlots - 1),
  };
}
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npm test -- tests/year-nav.test.ts`
Expected: PASS, 10 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: model the eight-slot year navigation with 更早 collapse"
```

---

## Task 6: Design tokens and base layout

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/base.css`
- Create: `src/layouts/BaseLayout.astro`
- Create: `src/components/SiteHeader.astro`, `src/components/SiteFooter.astro`, `src/components/LangSwitcher.astro`
- Modify: `src/pages/index.astro` (temporarily, to render the layout)

**Interfaces:**
- Consumes: `htmlLang`, `localeLabel`, `LOCALES` from Task 3.
- Produces: `BaseLayout` with props `{ locale: Locale; title: string; description?: string; path: string }` where `path` is locale-relative and used by `LangSwitcher` and (Task 11) `SeoHead`. All later page tasks wrap their content in `BaseLayout`.

- [ ] **Step 1: Write the tokens**

Values are copied from the approved mockups (spec §9.1).

```css
/* src/styles/tokens.css */
:root {
  --paper: #faf9f6;
  --ink: #12161c;
  --accent: #8c2f24;
  --rule-strong: #d8d4cb;
  --rule-hair: #e6e2d9;
  --notice-border: #c9b458;
  --notice-bg: rgba(201, 180, 88, 0.09);

  --serif: 'Songti TC', 'Noto Serif TC', serif;
  --sans: 'PingFang TC', 'Noto Sans TC', sans-serif;

  --measure: 34em;
  --gutter: 20px;
  --bp-wide: 720px;
}
```

No web fonts are loaded. Chinese and Japanese resolve to different system faces from the same stack, which is correct — each locale gets its native rendering.

- [ ] **Step 2: Write the base stylesheet**

```css
/* src/styles/base.css */
@import './tokens.css';

*, *::before, *::after { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--paper);
  color: var(--ink);
  font-family: var(--serif);
  line-height: 1.75;
}

a { color: var(--accent); }

img { max-width: 100%; height: auto; }

.skip-link {
  position: absolute;
  left: -9999px;
}
.skip-link:focus {
  left: var(--gutter);
  top: var(--gutter);
  background: var(--paper);
  padding: 8px 14px;
  z-index: 10;
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* Responsive visibility. Both forms of the two disclosure controls ship in the
   markup; display:none (not visually-hidden) keeps the inactive copy out of the
   accessibility tree so it is never announced twice. */
.wide-only { display: none; }
@media (min-width: 720px) {
  .wide-only { display: revert; }
  .narrow-only { display: none; }
}
```

- [ ] **Step 3: Write the language switcher**

```astro
---
// src/components/LangSwitcher.astro
import { getRelativeLocaleUrl } from 'astro:i18n';
import { LOCALES, localeLabel, type Locale } from '../lib/locale';

interface Props { locale: Locale; path: string }
const { locale, path } = Astro.props;
---
<nav class="lang" aria-label="Language">
  {LOCALES.map((l, i) => (
    <>
      {i > 0 && <span aria-hidden="true"> · </span>}
      {l === locale
        ? <span aria-current="true">{localeLabel(l)}</span>
        : <a href={getRelativeLocaleUrl(l, path)} lang={l === 'zh-tw' ? 'zh-Hant' : l}>{localeLabel(l)}</a>}
    </>
  ))}
</nav>
```

Because every event exists in every locale (Task 4's fallback), the switcher never needs a "not available" state for events.

- [ ] **Step 4: Write the header**

```astro
---
// src/components/SiteHeader.astro
import { Image } from 'astro:assets';
import { getRelativeLocaleUrl } from 'astro:i18n';
import LangSwitcher from './LangSwitcher.astro';
import logo from '../images/logo/FRAlogo.png';
import type { Locale } from '../lib/locale';

interface Props { locale: Locale; path: string }
const { locale, path } = Astro.props;

const NAV: Record<Locale, Array<{ href: string; label: string }>> = {
  'zh-tw': [
    { href: 'conservative-values/', label: '保守價值' },
    { href: 'domestic/', label: '國內活動' },
    { href: 'international/', label: '國際交流' },
    { href: 'about/', label: '關於本會' },
  ],
  ja: [
    { href: 'conservative-values/', label: '保守的価値' },
    { href: 'domestic/', label: '国内活動' },
    { href: 'international/', label: '国際交流' },
    { href: 'about/', label: '当会について' },
  ],
  en: [
    { href: 'conservative-values/', label: 'Values' },
    { href: 'domestic/', label: 'Domestic' },
    { href: 'international/', label: 'International' },
    { href: 'about/', label: 'About' },
  ],
};
const items = NAV[locale];
---
<header class="site-header">
  <a class="brand" href={getRelativeLocaleUrl(locale, '')}>
    <Image src={logo} alt="福和會" width={26} height={26} />
  </a>

  <!-- Wide: the full row. Narrow: a no-JS disclosure. Both are generated from
       `items`, so they cannot drift from each other. -->
  <nav class="wide-only" aria-label="Sections">
    {items.map((i) => <a href={getRelativeLocaleUrl(locale, i.href)}>{i.label}</a>)}
  </nav>

  <details class="narrow-only">
    <summary aria-label="Menu">☰</summary>
    <nav aria-label="Sections">
      {items.map((i) => <a href={getRelativeLocaleUrl(locale, i.href)}>{i.label}</a>)}
    </nav>
  </details>

  <LangSwitcher locale={locale} path={path} />
</header>
```

The logo is imported through `astro:assets` like every other image, so the Global Constraint "no image may live in `public/`" holds with **no exception**. It gets optimisation and automatic base-path prefixing for free; a `public/` copy would have needed a manual `BASE_URL` prefix and would have 404'd on the project subpath if anyone forgot.

- [ ] **Step 5: Write the footer and layout**

```astro
---
// src/components/SiteFooter.astro
import type { Locale } from '../lib/locale';
interface Props { locale: Locale }
const { locale } = Astro.props;
const RIGHTS: Record<Locale, string> = {
  'zh-tw': '社團法人台灣福和會',
  ja: '台湾福和会',
  en: 'FRA Taiwan',
};
---
<footer class="site-footer"><p>{RIGHTS[locale]}</p></footer>
```

```astro
---
// src/layouts/BaseLayout.astro
import SiteHeader from '../components/SiteHeader.astro';
import SiteFooter from '../components/SiteFooter.astro';
import { htmlLang, type Locale } from '../lib/locale';
import '../styles/base.css';

interface Props { locale: Locale; title: string; description?: string; path: string }
const { locale, title, description, path } = Astro.props;
---
<!doctype html>
<html lang={htmlLang(locale)}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
    {description && <meta name="description" content={description} />}
  </head>
  <body>
    <a class="skip-link" href="#main">跳到主要內容</a>
    <SiteHeader locale={locale} path={path} />
    <main id="main"><slot /></main>
    <SiteFooter locale={locale} />
  </body>
</html>
```

`SeoHead` (Task 11) is inserted into `<head>` later; leaving it out now keeps this task independently reviewable.

- [ ] **Step 6: Add the logo and a temporary page to see it**

```bash
mkdir -p src/images/logo
curl -sSL -o src/images/logo/FRAlogo.png https://www.fratwn.org/images/FRAlogo.png
```

Verify it is a real PNG and not an error page: `file src/images/logo/FRAlogo.png`
should report PNG image data. `astro:assets` fails the build on a corrupt image,
so a silent 404 body would surface at build time rather than as a broken logo.

```astro
---
// src/pages/index.astro — temporary, replaced in Task 12
import BaseLayout from '../layouts/BaseLayout.astro';
---
<BaseLayout locale="zh-tw" title="福和會" path="">
  <p>建置中</p>
</BaseLayout>
```

- [ ] **Step 7: Verify**

Run: `npm run build && npx astro preview`
Expected: build succeeds. In the browser, confirm at a wide viewport that the nav row shows and the ☰ does not; below 720 px that the ☰ shows and the row does not; and that **resizing the window switches between them without a reload** — the behaviour the legacy `window.innerWidth` scripts never had.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add design tokens, base layout, header, footer, language switcher"
```

---

## Task 7: Event card component

**Files:**
- Create: `src/components/EventCard.astro`, `src/components/ExternalIcon.astro`, `src/components/TranslationNotice.astro`
- Modify: `src/styles/base.css`

**Interfaces:**
- Consumes: `formatEventDate` (Task 3), `resolveProse` (Task 4), `EventData`/`ProseData` (Task 2).
- Produces: `EventCard` with props
```ts
{ locale: Locale; slug: string; data: EventData;
  prose: { title: string; summary?: string }; state: ProseState; lang: string;
  heroImage: ImageMetadata; }
```
Task 8 renders a list of these.

- [ ] **Step 1: Write the external-link icon**

```astro
---
// src/components/ExternalIcon.astro
---
<svg width="8" height="8" viewBox="0 0 10 10" aria-hidden="true" focusable="false" class="ext-icon">
  <path d="M3 1h6v6M9 1L1 9" fill="none" stroke="currentColor" stroke-width="1.4" />
</svg>
```

An inline SVG, not a `↗` character: that glyph resolves from whichever font falls through, which in a CJK stack is inconsistent and often mis-baselined against Chinese text.

- [ ] **Step 2: Write the translation notice**

```astro
---
// src/components/TranslationNotice.astro
import { getRelativeLocaleUrl } from 'astro:i18n';
import type { Locale } from '../lib/locale';
import type { ProseState } from '../lib/translation';

interface Props { state: ProseState; locale: Locale; slug: string }
const { state, locale, slug } = Astro.props;

const FALLBACK: Record<Locale, string> = {
  'zh-tw': '',
  ja: 'この記事の日本語訳はまだありません。繁体字中国語の原文を表示しています。',
  en: 'Not yet available in English — shown in Traditional Chinese.',
};
const AI: Record<Locale, string> = {
  'zh-tw': 'AI 翻譯,尚未經專人審閱。',
  ja: 'AI翻訳です。専門家による確認はまだ行われていません。',
  en: 'AI-generated translation, not yet reviewed.',
};
const CHINESE_PAGE: Record<Locale, string> = {
  'zh-tw': '',
  ja: '中国語版を見る',
  en: 'View the Chinese page',
};
---
{state === 'fallback' && (
  <p class="notice">
    {FALLBACK[locale]}
    <a href={getRelativeLocaleUrl('zh-tw', `events/${slug}/`)}>{CHINESE_PAGE[locale]}</a>
  </p>
)}
{state === 'ai' && <p class="notice">{AI[locale]}</p>}
```

- [ ] **Step 3: Write the card**

```astro
---
// src/components/EventCard.astro
import { Image } from 'astro:assets';
import { getRelativeLocaleUrl } from 'astro:i18n';
import ExternalIcon from './ExternalIcon.astro';
import TranslationNotice from './TranslationNotice.astro';
import { formatEventDateRange, type Locale } from '../lib/locale';
import type { ProseState } from '../lib/translation';
import type { EventData } from '../content/schema';

interface Props {
  locale: Locale;
  slug: string;
  data: EventData;
  prose: { title: string; summary?: string };
  state: ProseState;
  lang: string;
  heroImage: ImageMetadata;
}
const { locale, slug, data, prose, state, lang, heroImage } = Astro.props;
const href = getRelativeLocaleUrl(locale, `events/${slug}/`);

const PHOTOS: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `${n} 張照片`,
  ja: (n) => `写真 ${n} 枚`,
  en: (n) => (n === 1 ? '1 photo' : `${n} photos`),
};
const MORE: Record<Locale, string> = { 'zh-tw': '更多…', ja: '詳細…', en: 'more…' };
const REPORTS: Record<Locale, string> = { 'zh-tw': '相關報導', ja: '関連報道', en: 'Coverage' };
const isFallback = state === 'fallback';
---
<article class="card">
  <a href={href} class="card-thumb" tabindex="-1" aria-hidden="true">
    <Image src={heroImage} alt="" width={336} height={224} loading="lazy" />
  </a>

  <div class="card-body">
    <p class="card-meta">
      {formatEventDateRange(data.date, data.dateEnd, locale)} · {PHOTOS[locale](data.gallery.length)}
    </p>

    <h3 class="card-title">
      <a href={href} lang={isFallback ? lang : undefined}>{prose.title}</a>
    </h3>

    <TranslationNotice state={state} locale={locale} slug={slug} />

    {prose.summary && (
      <p class="card-summary" lang={isFallback ? lang : undefined}>
        {prose.summary}
        <a href={href} class="card-more">{MORE[locale]}</a>
      </p>
    )}

    {data.links.length > 0 && (
      <p class="card-links">
        <span class="card-links-label">{REPORTS[locale]}</span>
        {data.links.map((l) => (
          <a href={l.url} target="_blank" rel="noopener noreferrer">
            {l.source}<ExternalIcon />
          </a>
        ))}
      </p>
    )}
  </div>
</article>
```

Three deliberate choices:

1. **The card is not a single link.** Only the title, the thumbnail and `更多…` are clickable. The prose between them stays selectable so a visitor can copy it into a translation tool — the mechanism the fallback state depends on. A full-card click target would swallow text selection and quietly break that.
2. The thumbnail link is `tabindex="-1" aria-hidden="true"` because it duplicates the title link; without this, every card costs keyboard users two tabs to the same destination.
3. **All report links render** — no cap, no overflow count. They are the evidence an event drew outside press.

- [ ] **Step 4: Add card styles**

```css
/* append to src/styles/base.css */
.card { display: flex; gap: 18px; align-items: flex-start;
        padding: 18px 0; border-bottom: 1px solid var(--rule-hair); }
.card-thumb { flex: none; }
.card-thumb img { width: 168px; height: 112px; object-fit: cover; display: block; }
.card-body { min-width: 0; }
.card-meta { font-size: 11px; letter-spacing: .16em; opacity: .6; margin: 0 0 5px; }
.card-title { margin: 0; font-size: 18px; font-weight: 600; line-height: 1.45; }
.card-title a { color: inherit; text-decoration: none;
                border-bottom: 1px solid rgba(140, 47, 36, .4); }
.card-summary { margin: 7px 0 0; font-size: 13px; opacity: .72; }
.card-more { white-space: nowrap; margin-left: 4px; text-decoration: none; }
.card-links { margin-top: 9px; font-size: 11.5px; line-height: 2.1; }
.card-links-label { opacity: .5; margin-right: 8px; }
.card-links a { margin-right: 11px; text-decoration: none;
                border-bottom: 1px solid rgba(140, 47, 36, .3); }
.ext-icon { margin-left: 3px; opacity: .5; vertical-align: 1px; }
.notice { font-size: 11.5px; line-height: 1.6; margin: 8px 0 0;
          padding: 6px 10px; border-left: 2px solid var(--notice-border);
          background: var(--notice-bg); }

@media (max-width: 719px) {
  .card { flex-direction: column; gap: 12px; }
  .card-thumb img { width: 100%; height: 180px; }
}
```

- [ ] **Step 5: Verify against the fixtures**

There is no page rendering cards yet — Task 8 builds it. For now confirm the project still compiles:

Run: `npm run build`
Expected: PASS. (`EventCard` is not yet imported by any route, so this only checks syntax.)

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add event card with selectable prose and full report-link list"
```

---

## Task 8: Section listing pages

**Files:**
- Create: `src/pages/[locale]/[section]/index.astro`, `src/pages/[locale]/[section]/[year].astro`
- Create: `src/components/YearNav.astro`, `src/components/Hero.astro`, `src/lib/events.ts`
- Test: `tests/events.test.ts`

**Interfaces:**
- Consumes: `buildYearNav` (Task 5), `resolveProse` (Task 4), `EventCard` (Task 7).
- Produces: `src/lib/events.ts` exporting
```ts
export interface LoadedEvent { slug: string; data: EventData; }
export function groupByYear(events: LoadedEvent[]): Array<{ year: number; count: number; events: LoadedEvent[] }>
export function sortNewestFirst(events: LoadedEvent[]): LoadedEvent[]
```
Task 9 reuses `sortNewestFirst`; Task 12 uses it to resolve `#recent`.

- [ ] **Step 1: Write the failing grouping test**

```ts
// tests/events.test.ts
import { describe, it, expect } from 'vitest';
import { groupByYear, sortNewestFirst } from '../src/lib/events';

const ev = (slug: string, date: string) => ({ slug, data: { date } as any });

describe('sortNewestFirst', () => {
  it('orders by date descending', () => {
    const out = sortNewestFirst([ev('a', '2024-01-01'), ev('b', '2026-05-02'), ev('c', '2025-12-11')]);
    expect(out.map((e) => e.slug)).toEqual(['b', 'c', 'a']);
  });

  it('breaks ties on the same date by slug, so ordering is deterministic', () => {
    const out = sortNewestFirst([ev('20260411-2', '2026-04-11'), ev('20260411', '2026-04-11')]);
    expect(out.map((e) => e.slug)).toEqual(['20260411', '20260411-2']);
  });

  it('does not mutate its input', () => {
    const input = [ev('a', '2024-01-01'), ev('b', '2026-05-02')];
    sortNewestFirst(input);
    expect(input.map((e) => e.slug)).toEqual(['a', 'b']);
  });
});

describe('groupByYear', () => {
  it('groups descending by year with counts', () => {
    const groups = groupByYear([
      ev('a', '2024-01-01'), ev('b', '2026-05-02'),
      ev('c', '2026-01-17'), ev('d', '2025-12-11'),
    ]);
    expect(groups.map((g) => [g.year, g.count])).toEqual([[2026, 2], [2025, 1], [2024, 1]]);
  });

  it('sorts events inside each year newest first', () => {
    const groups = groupByYear([ev('c', '2026-01-17'), ev('b', '2026-05-02')]);
    expect(groups[0].events.map((e) => e.slug)).toEqual(['b', 'c']);
  });

  it('reads the year from the string, never from a Date', () => {
    // 2026-01-01 would become 2025 if parsed as UTC then read in a negative offset.
    expect(groupByYear([ev('a', '2026-01-01')])[0].year).toBe(2026);
  });

  it('returns an empty array for no events', () => {
    expect(groupByYear([])).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- tests/events.test.ts`
Expected: FAIL — cannot resolve `../src/lib/events`.

- [ ] **Step 3: Implement the grouping helpers**

```ts
// src/lib/events.ts
import type { EventData } from '../content/schema';

export interface LoadedEvent {
  slug: string;
  data: EventData;
}

export function sortNewestFirst<T extends LoadedEvent>(events: readonly T[]): T[] {
  return [...events].sort(
    (a, b) => b.data.date.localeCompare(a.data.date) || a.slug.localeCompare(b.slug),
  );
}

export function groupByYear<T extends LoadedEvent>(events: readonly T[]) {
  const buckets = new Map<number, T[]>();
  for (const e of events) {
    // Year comes from the string. Parsing to a Date first would move
    // 2026-01-01 into 2025 anywhere west of UTC.
    const year = Number(e.data.date.slice(0, 4));
    const bucket = buckets.get(year);
    if (bucket) bucket.push(e);
    else buckets.set(year, [e]);
  }
  return [...buckets.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({
      year,
      count: list.length,
      events: sortNewestFirst(list),
    }));
}
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npm test -- tests/events.test.ts`
Expected: PASS, 8 tests.

- [ ] **Step 5: Write the year navigation component**

```astro
---
// src/components/YearNav.astro
import { getRelativeLocaleUrl } from 'astro:i18n';
import { buildYearNav } from '../lib/year-nav';
import type { Locale } from '../lib/locale';

interface Props {
  locale: Locale;
  section: string;
  years: Array<{ year: number; count: number }>;
  currentKey: string;
}
const { locale, section, years, currentKey } = Astro.props;

const RECENT: Record<Locale, string> = { 'zh-tw': '最新', ja: '最新', en: 'Recent' };
const EARLIER: Record<Locale, string> = { 'zh-tw': '更早', ja: 'もっと前', en: 'Earlier' };

const nav = buildYearNav(years, { currentKey, recentLabel: RECENT[locale] });
const hrefFor = (key: string) =>
  getRelativeLocaleUrl(locale, key === 'recent' ? `${section}/` : `${section}/${key}/`);
const all = [...nav.tabs, ...nav.collapsed];
---
<!-- Wide: up to eight slots, the last being 更早 when anything is collapsed. -->
<nav class="year-nav wide-only" aria-label="Year">
  {nav.tabs.map((t) => (
    <a href={hrefFor(t.key)} aria-current={t.current ? 'page' : undefined}>
      {t.label} <span class="count">{t.count}</span>
    </a>
  ))}
  {nav.collapsed.length > 0 && (
    <details class="year-more">
      <summary>{EARLIER[locale]}</summary>
      <div class="year-more-panel">
        {nav.collapsed.map((c) => (
          <a href={hrefFor(c.key)} aria-current={c.current ? 'page' : undefined}>
            {c.label} <span class="count">{c.count}</span>
          </a>
        ))}
      </div>
    </details>
  )}
</nav>

<!-- Narrow: one disclosure listing every year individually, nothing collapsed.
     There is no width pressure inside a dropdown, so 更早 does not apply here. -->
<details class="year-select narrow-only">
  <summary>
    {all.find((e) => e.current)?.label ?? RECENT[locale]}
    <span class="count">{all.find((e) => e.current)?.count}</span>
  </summary>
  <div class="year-select-panel">
    {all.map((e) => (
      <a href={hrefFor(e.key)} aria-current={e.current ? 'page' : undefined}>
        {e.label} <span class="count">{e.count}</span>
      </a>
    ))}
  </div>
</details>
```

Both forms are generated from the same `years` array, so they cannot disagree. `<details>` gives a disclosure with no JavaScript.

- [ ] **Step 6: Write the hero**

```astro
---
// src/components/Hero.astro
import { Image } from 'astro:assets';
import { getRelativeLocaleUrl } from 'astro:i18n';
import { formatEventDateRange, type Locale } from '../lib/locale';

interface Props {
  locale: Locale; slug: string; title: string; date: string; dateEnd?: string;
  photoCount: number; image: ImageMetadata; lang?: string;
}
const { locale, slug, title, date, dateEnd, photoCount, image, lang } = Astro.props;
const href = getRelativeLocaleUrl(locale, `events/${slug}/`);
const PHOTOS: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `${n} 張照片`,
  ja: (n) => `写真 ${n} 枚`,
  en: (n) => (n === 1 ? '1 photo' : `${n} photos`),
};
---
<section class="hero">
  <a href={href} tabindex="-1" aria-hidden="true">
    <Image src={image} alt="" width={1600} height={720} loading="eager" />
  </a>
  <div class="hero-caption">
    <p class="hero-meta">{formatEventDateRange(date, dateEnd, locale)} · {PHOTOS[locale](photoCount)}</p>
    <h2 class="hero-title"><a href={href} lang={lang}>{title}</a></h2>
  </div>
</section>
```

`loading="eager"` — this is the one image above the fold on every listing page.

- [ ] **Step 7: Write the section index route**

```astro
---
// src/pages/[locale]/[section]/index.astro
import { getCollection, render } from 'astro:content';
import BaseLayout from '../../../layouts/BaseLayout.astro';
import YearNav from '../../../components/YearNav.astro';
import Hero from '../../../components/Hero.astro';
import EventCard from '../../../components/EventCard.astro';
import { groupByYear } from '../../../lib/events';
import { resolveProse } from '../../../lib/translation';
import { LOCALES, type Locale } from '../../../lib/locale';

export async function getStaticPaths() {
  const sections = ['domestic', 'international'] as const;
  return LOCALES.flatMap((locale) =>
    sections.map((section) => ({ params: { locale, section } })),
  );
}

const { locale, section } = Astro.params as { locale: Locale; section: string };

const allEvents = await getCollection('events', (e) => e.data.section === section);
const prose = await getCollection('eventProse');
const proseIds = new Set(prose.map((p) => p.id));
const proseById = new Map(prose.map((p) => [p.id, p]));
const translationOf = (id: string) => proseById.get(id)?.data.translation;

const groups = groupByYear(allEvents.map((e) => ({ slug: e.id, data: e.data })));
const current = groups[0];

const images = import.meta.glob<{ default: ImageMetadata }>('../../../images/*.jpg');
const loadImage = async (file: string) => (await images[`../../../images/${file}`]()).default;

const cards = await Promise.all(
  (current?.events ?? []).map(async (e) => {
    const r = resolveProse(e.slug, locale, proseIds, translationOf);
    const p = proseById.get(r.entryId)!;
    return { ...e, resolved: r, prose: p.data, heroImage: await loadImage(e.data.hero) };
  }),
);

const TITLES: Record<string, Record<Locale, string>> = {
  domestic: { 'zh-tw': '國內活動', ja: '国内活動', en: 'Domestic Activities' },
  international: { 'zh-tw': '國際交流', ja: '国際交流', en: 'International Exchange' },
};
const heading = TITLES[section][locale];
const lead = cards[0];
---
<BaseLayout locale={locale} title={`${heading} — 福和會`} path={`${section}/`}>
  {lead && (
    <Hero
      locale={locale} slug={lead.slug} title={lead.prose.title}
      date={lead.data.date} dateEnd={lead.data.dateEnd}
      photoCount={lead.data.gallery.length} image={lead.heroImage}
      lang={lead.resolved.state === 'fallback' ? lead.resolved.lang : undefined}
    />
  )}

  <h1 class="section-label">{heading}</h1>

  <YearNav
    locale={locale} section={section} currentKey="recent"
    years={groups.map((g) => ({ year: g.year, count: g.count }))}
  />

  <div class="listing">
    {cards.map((c) => (
      <EventCard
        locale={locale} slug={c.slug} data={c.data}
        prose={c.prose} state={c.resolved.state} lang={c.resolved.lang}
        heroImage={c.heroImage}
      />
    ))}
  </div>
</BaseLayout>
```

- [ ] **Step 8: Write the year archive route**

`[year].astro` is the same page with two differences: `getStaticPaths` enumerates every year **except** the newest (which is the index route), and `currentKey` is the year.

```astro
---
// src/pages/[locale]/[section]/[year].astro
import { getCollection } from 'astro:content';
import BaseLayout from '../../../layouts/BaseLayout.astro';
import YearNav from '../../../components/YearNav.astro';
import Hero from '../../../components/Hero.astro';
import EventCard from '../../../components/EventCard.astro';
import { groupByYear } from '../../../lib/events';
import { resolveProse } from '../../../lib/translation';
import { LOCALES, type Locale } from '../../../lib/locale';

export async function getStaticPaths() {
  const sections = ['domestic', 'international'] as const;
  const paths = [];
  for (const section of sections) {
    const events = await getCollection('events', (e) => e.data.section === section);
    const groups = groupByYear(events.map((e) => ({ slug: e.id, data: e.data })));
    // Skip groups[0]: the newest year is served by index.astro as 最新.
    for (const g of groups.slice(1)) {
      for (const locale of LOCALES) {
        paths.push({ params: { locale, section, year: String(g.year) } });
      }
    }
  }
  return paths;
}

const { locale, section, year } = Astro.params as { locale: Locale; section: string; year: string };

const allEvents = await getCollection('events', (e) => e.data.section === section);
const prose = await getCollection('eventProse');
const proseIds = new Set(prose.map((p) => p.id));
const proseById = new Map(prose.map((p) => [p.id, p]));
const translationOf = (id: string) => proseById.get(id)?.data.translation;

const groups = groupByYear(allEvents.map((e) => ({ slug: e.id, data: e.data })));
const group = groups.find((g) => String(g.year) === year)!;

const images = import.meta.glob<{ default: ImageMetadata }>('../../../images/*.jpg');
const loadImage = async (file: string) => (await images[`../../../images/${file}`]()).default;

const cards = await Promise.all(
  group.events.map(async (e) => {
    const r = resolveProse(e.slug, locale, proseIds, translationOf);
    const p = proseById.get(r.entryId)!;
    return { ...e, resolved: r, prose: p.data, heroImage: await loadImage(e.data.hero) };
  }),
);

const TITLES: Record<string, Record<Locale, string>> = {
  domestic: { 'zh-tw': '國內活動', ja: '国内活動', en: 'Domestic Activities' },
  international: { 'zh-tw': '國際交流', ja: '国際交流', en: 'International Exchange' },
};
const heading = TITLES[section][locale];
const lead = cards[0];
---
<BaseLayout locale={locale} title={`${heading} ${year} — 福和會`} path={`${section}/${year}/`}>
  {lead && (
    <Hero
      locale={locale} slug={lead.slug} title={lead.prose.title}
      date={lead.data.date} dateEnd={lead.data.dateEnd}
      photoCount={lead.data.gallery.length} image={lead.heroImage}
      lang={lead.resolved.state === 'fallback' ? lead.resolved.lang : undefined}
    />
  )}
  <h1 class="section-label">{heading} {year}</h1>
  <YearNav
    locale={locale} section={section} currentKey={year}
    years={groups.map((g) => ({ year: g.year, count: g.count }))}
  />
  <div class="listing">
    {cards.map((c) => (
      <EventCard
        locale={locale} slug={c.slug} data={c.data}
        prose={c.prose} state={c.resolved.state} lang={c.resolved.lang}
        heroImage={c.heroImage}
      />
    ))}
  </div>
</BaseLayout>
```

The hero on a year archive is that year's newest event, so the pattern holds throughout.

- [ ] **Step 9: Add listing styles**

```css
/* append to src/styles/base.css */
.hero { position: relative; }
.hero img { width: 100%; height: 230px; object-fit: cover; display: block; }
.hero-caption { position: absolute; inset: auto 0 0 0; padding: 26px 22px 18px;
  background: linear-gradient(to top, rgba(12,14,18,.88), rgba(12,14,18,0)); color: #f7f5f0; }
.hero-meta { font-size: 11px; letter-spacing: .2em; opacity: .75; margin: 0 0 7px; }
.hero-title { margin: 0; font-size: 23px; font-weight: 600; line-height: 1.4;
  max-width: var(--measure); }
.hero-title a { color: inherit; text-decoration: none;
  border-bottom: 1px solid rgba(247,245,240,.45); }

.section-label { font-size: 11px; letter-spacing: .22em; color: var(--accent);
  font-weight: 400; margin: 20px var(--gutter) 12px; }

.year-nav { display: flex; gap: 20px; align-items: baseline; font-size: 13px;
  border-bottom: 1px solid var(--rule-strong); padding: 0 var(--gutter) 10px; }
.year-nav a { text-decoration: none; color: inherit; opacity: .75; white-space: nowrap; }
.year-nav a[aria-current="page"] { opacity: 1; font-weight: 600;
  border-bottom: 2px solid var(--accent); padding-bottom: 9px; margin-bottom: -11px; }
.count { font-size: 11px; opacity: .6; }

.year-more, .year-select { position: relative; }
.year-more summary, .year-select summary { cursor: pointer; color: var(--accent); }
.year-more-panel, .year-select-panel { position: absolute; z-index: 5; background: #fff;
  border: 1px solid var(--rule-strong); box-shadow: 0 6px 20px rgba(0,0,0,.09);
  display: flex; flex-direction: column; min-width: 130px; }
.year-more-panel a, .year-select-panel a { padding: 8px 14px; text-decoration: none;
  color: inherit; border-bottom: 1px solid var(--rule-hair); }

.year-select { margin: 0 var(--gutter); }
.year-select summary { border: 1px solid var(--rule-strong); background: #fff;
  padding: 9px 12px; font-size: 14px; list-style: none; }
.listing { padding: 4px var(--gutter) var(--gutter); }
```

- [ ] **Step 10: Verify**

Run: `npm run build && npx astro preview`
Expected: six section index pages (3 locales × 2 sections). Visit `/fratwn/en/domestic/` and confirm the `20260117` card shows the English fallback notice with its title in a `lang="zh-Hant"` element, while `20260502` shows English prose with no notice. Confirm the year row and the mobile dropdown swap at 720 px on resize with no reload.

Note: with only two fixture events there is a single year, so 更早 will not appear yet. Task 15 exercises it with real data.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: add section listing and year archive pages with hero and year nav"
```

---

## Task 9: Event pages

**Files:**
- Create: `src/pages/[locale]/events/[slug].astro`, `src/components/Gallery.astro`

**Interfaces:**
- Consumes: `resolveProse` (Task 4), `TranslationNotice` (Task 7), `formatEventDate` (Task 3).
- Produces: the canonical event URL `/{locale}/events/{slug}/` that Tasks 7, 8 and 12 all link to.

- [ ] **Step 1: Write the gallery**

```astro
---
// src/components/Gallery.astro
import { Image } from 'astro:assets';
import type { Locale } from '../lib/locale';

interface Props { locale: Locale; files: string[]; images: ImageMetadata[] }
const { locale, files, images } = Astro.props;

const S3_BASE = 'https://www.fratwn.org/images';
const LABEL: Record<Locale, (n: number) => string> = {
  'zh-tw': (n) => `活動照片,共 ${n} 張`,
  ja: (n) => `イベント写真 全 ${n} 枚`,
  en: (n) => `Event photographs, ${n} in total`,
};
---
<section class="gallery" aria-label={LABEL[locale](files.length)}>
  {images.map((img, i) => (
    <Image
      src={img}
      alt=""
      loading="lazy"
      width={640}
      height={427}
      data-archive={`${S3_BASE}/${files[i]}`}
    />
  ))}
</section>
```

Two things carry weight here:

- **`alt=""`.** These are decorative in the accessibility sense: the section has an accessible name giving the count, and 1,100 individually described photographs is not a deliverable anyone can honestly promise. Inventing descriptions would be worse than declaring them decorative. (The legacy site sets every image's `alt` to the event title, which is no more informative.)
- **`data-archive`.** Astro fingerprints derivative filenames, so the original `YYYYMMDD_NN.jpg` name — and with it the ability to derive the S3 URL — is destroyed in the output. Without this attribute there is no path back from a page to its source photograph. It is metadata, never a visible link, so a stale bucket degrades to a dead string nobody sees rather than a broken link a visitor clicks. The owner recovers every original for an event with `$$('[data-archive]').map(e => e.dataset.archive)`.

- [ ] **Step 2: Write the event page**

```astro
---
// src/pages/[locale]/events/[slug].astro
import { getCollection, render } from 'astro:content';
import BaseLayout from '../../../layouts/BaseLayout.astro';
import Gallery from '../../../components/Gallery.astro';
import TranslationNotice from '../../../components/TranslationNotice.astro';
import { formatEventDateRange, LOCALES, type Locale } from '../../../lib/locale';
import { resolveProse } from '../../../lib/translation';

export async function getStaticPaths() {
  const events = await getCollection('events');
  return events.flatMap((e) => LOCALES.map((locale) => ({ params: { locale, slug: e.id } })));
}

const { locale, slug } = Astro.params as { locale: Locale; slug: string };

const event = (await getCollection('events')).find((e) => e.id === slug)!;
const prose = await getCollection('eventProse');
const proseIds = new Set(prose.map((p) => p.id));
const proseById = new Map(prose.map((p) => [p.id, p]));

const resolved = resolveProse(slug, locale, proseIds, (id) => proseById.get(id)?.data.translation);
const entry = proseById.get(resolved.entryId)!;
const { Content } = await render(entry);

const images = import.meta.glob<{ default: ImageMetadata }>('../../../images/*.jpg');
const gallery = await Promise.all(
  event.data.gallery.map(async (f) => (await images[`../../../images/${f}`]()).default),
);

const isFallback = resolved.state === 'fallback';
---
<BaseLayout
  locale={locale}
  title={`${entry.data.title} — 福和會`}
  description={entry.data.summary}
  path={`events/${slug}/`}
>
  <article class="event">
    <p class="event-date">
      <time datetime={event.data.date}>
        {formatEventDateRange(event.data.date, event.data.dateEnd, locale)}
      </time>
    </p>
    <h1 lang={isFallback ? resolved.lang : undefined}>{entry.data.title}</h1>
    {entry.data.subtitle && (
      <p class="event-subtitle" lang={isFallback ? resolved.lang : undefined}>
        {entry.data.subtitle}
      </p>
    )}

    <TranslationNotice state={resolved.state} locale={locale} slug={slug} />

    <div class="event-body" lang={isFallback ? resolved.lang : undefined}>
      <Content />
    </div>

    {event.data.links.length > 0 && (
      <ul class="event-links">
        {event.data.links.map((l) => (
          <li><a href={l.url} target="_blank" rel="noopener noreferrer">{l.source}</a></li>
        ))}
      </ul>
    )}
  </article>

  <Gallery locale={locale} files={event.data.gallery} images={gallery} />
</BaseLayout>
```

The `lang` attribute on the fallback prose is load-bearing, not decoration: it is what makes Chrome and Safari offer to translate that block, and what stops a screen reader pronouncing Chinese with an English voice.

- [ ] **Step 3: Add event styles**

```css
/* append to src/styles/base.css */
.event { padding: 24px var(--gutter); max-width: 42em; }
.event-date { font-size: 11px; letter-spacing: .16em; opacity: .6; margin: 0 0 6px; }
.event h1 { font-size: 26px; line-height: 1.4; margin: 0; font-weight: 600; }
.event-subtitle { font-size: 15px; opacity: .8; margin: 8px 0 0; }
.event-body { margin-top: 18px; }
.event-links { margin-top: 20px; padding-left: 1.2em; font-size: 13px; }
.gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px; padding: 0 var(--gutter) var(--gutter); }
.gallery img { width: 100%; height: 120px; object-fit: cover; display: block; }
```

- [ ] **Step 4: Verify**

Run: `npm run build && npx astro preview`
Expected: six event pages (2 fixtures × 3 locales). Check:

- `/fratwn/en/events/20260117/` shows the fallback notice and Chinese prose inside `lang="zh-Hant"`.
- `/fratwn/en/events/20260502/` shows English prose with no notice.
- View source on any gallery image and confirm `data-archive` carries a `https://www.fratwn.org/images/…` URL while `src` carries a fingerprinted local path.
- No `<script>` tag appears in the output.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add event pages with gallery and archive metadata"
```

---

## Task 10: Static content pages

**Files:**
- Create: `src/content/pages/` content, `src/pages/[locale]/[page].astro`
- Modify: `src/content.config.ts`

**Interfaces:**
- Consumes: `BaseLayout` (Task 6).
- Produces: routes `/{locale}/about/`, `/{locale}/conservative-values/`, `/{locale}/daily-news/`, `/{locale}/forum/`.

**Before writing code, resolve open question 5 from the spec.** Run:

```bash
grep -c '<p class="title"' legacy/About.html
grep -o '<p class="title"[^>]*>[^<]*' legacy/About.html | sed 's/.*>//' | sort -u
```

`About.html` carries 27 `<p class="title">` blocks. If those are repeated copies of ~8 distinct items (as the same command on `AboutEN.html` suggests: 23 blocks, 8 unique), About is a single prose page and this task stands as written. **If they turn out to be structured records — officers, milestones, founding documents — stop and add a schema for them before continuing.** Report which you found.

- [ ] **Step 1: Extend the collections**

```ts
// append to src/content.config.ts
import { z } from 'zod';

const pages = defineCollection({
  loader: glob({
    pattern: '**/{zh-tw,ja,en}.md',
    base: './src/content/pages',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    title: z.string().min(1),
    order: z.number().default(0),
    translation: z.enum(['human', 'ai']).default('human'),
  }),
});

// update the export:
export const collections = { events, eventProse, pages };
```

Page ids take the shape `about/zh-tw`, matching the event prose convention.

- [ ] **Step 2: Create placeholder content for the four pages**

Real content arrives in Task 15. These exist so the routes build now.

```markdown
<!-- src/content/pages/about/zh-tw.md -->
---
title: 關於本會
---

內容待遷移。
```

Repeat for `conservative-values/zh-tw.md` (`title: 保守價值`), `daily-news/zh-tw.md` (`title: 十分鐘知天下`), `forum/zh-tw.md` (`title: 左右大論壇`).

Create `about/en.md` and `about/ja.md` too, so at least one page exercises a real translation.

- [ ] **Step 3: Write the route**

```astro
---
// src/pages/[locale]/[page].astro
import { getCollection, render } from 'astro:content';
import BaseLayout from '../../layouts/BaseLayout.astro';
import TranslationNotice from '../../components/TranslationNotice.astro';
import { LOCALES, htmlLang, DEFAULT_LOCALE, type Locale } from '../../lib/locale';

const SLUGS = ['about', 'conservative-values', 'daily-news', 'forum'] as const;

export async function getStaticPaths() {
  return LOCALES.flatMap((locale) => SLUGS.map((page) => ({ params: { locale, page } })));
}

const { locale, page } = Astro.params as { locale: Locale; page: string };

const all = await getCollection('pages');
const byId = new Map(all.map((p) => [p.id, p]));

const wanted = byId.get(`${page}/${locale}`);
const fallback = byId.get(`${page}/${DEFAULT_LOCALE}`);
const entry = wanted ?? fallback;

if (!entry) {
  throw new Error(
    `Page "${page}" has no ${DEFAULT_LOCALE} content. Every page needs a zh-tw.md.`,
  );
}

const state = wanted ? (wanted.data.translation === 'ai' ? 'ai' : 'native') : 'fallback';
const lang = wanted ? htmlLang(locale) : htmlLang(DEFAULT_LOCALE);
const { Content } = await render(entry);
---
<BaseLayout locale={locale} title={`${entry.data.title} — 福和會`} path={`${page}/`}>
  <article class="event">
    <h1 lang={state === 'fallback' ? lang : undefined}>{entry.data.title}</h1>
    <TranslationNotice state={state} locale={locale} slug={page} />
    <div class="event-body" lang={state === 'fallback' ? lang : undefined}>
      <Content />
    </div>
  </article>
</BaseLayout>
```

This resolves the fallback inline rather than through `resolveProse`, because `TranslationNotice` links to `events/{slug}/` for events; for pages the Chinese equivalent is `{page}/`. **Note the known limitation:** the notice's "View the Chinese page" link will point at an events URL for these four pages. Fix it by adding an optional `href` prop to `TranslationNotice` and passing `getRelativeLocaleUrl('zh-tw', `${page}/`)` here.

- [ ] **Step 4: Add the `href` prop to TranslationNotice**

```astro
---
// src/components/TranslationNotice.astro — replace the Props interface and href use
interface Props { state: ProseState; locale: Locale; slug: string; href?: string }
const { state, locale, slug, href } = Astro.props;
const chineseHref = href ?? getRelativeLocaleUrl('zh-tw', `events/${slug}/`);
---
```

and use `chineseHref` in the anchor. Pass `href={getRelativeLocaleUrl('zh-tw', `${page}/`)}` from `[page].astro`.

- [ ] **Step 5: Verify**

Run: `npm run build && npx astro preview`
Expected: 12 page routes build. `/fratwn/ja/conservative-values/` shows the Chinese placeholder under a Japanese fallback notice whose link goes to `/fratwn/zh-tw/conservative-values/` — **not** to an events URL.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add about, values, daily-news and forum pages with locale fallback"
```

---

## Task 11: SEO head — hreflang, Open Graph, sitemap, robots

**Files:**
- Create: `src/components/SeoHead.astro`, `src/pages/robots.txt.ts`
- Modify: `src/layouts/BaseLayout.astro`, `astro.config.mjs`, `package.json`

**Interfaces:**
- Consumes: `alternates` (Task 3).
- Produces: every page emits canonical, `hreflang` ×3, `x-default`, and OG tags.

The legacy site has **no `lang` attribute, no `hreflang`, no sitemap and no `robots.txt`**, and its hand-maintained OG tags are stale — `og:url` points at `http://` and `og:description` describes a 2025 event while the hero shows a 2026 forum.

- [ ] **Step 1: Install the sitemap integration**

```bash
npm install @astrojs/sitemap
```

```js
// astro.config.mjs — add
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // …existing config…
  integrations: [sitemap({ i18n: { defaultLocale: 'zh-tw', locales: { 'zh-tw': 'zh-TW', ja: 'ja', en: 'en' } } })],
});
```

- [ ] **Step 2: Write the SEO head**

```astro
---
// src/components/SeoHead.astro
import { getAbsoluteLocaleUrl } from 'astro:i18n';
import { alternates, type Locale } from '../lib/locale';

interface Props {
  locale: Locale; title: string; description?: string; path: string; image?: string;
}
const { locale, title, description, path, image } = Astro.props;
const canonical = getAbsoluteLocaleUrl(locale, path);
const alts = alternates(path);
---
<link rel="canonical" href={canonical} />
{alts.map((a) => (
  <link rel="alternate" hreflang={a.hreflang} href={getAbsoluteLocaleUrl(a.locale, a.path)} />
))}

<meta property="og:type" content="website" />
<meta property="og:title" content={title} />
{description && <meta property="og:description" content={description} />}
<meta property="og:url" content={canonical} />
{image && <meta property="og:image" content={image} />}
<meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} />
```

- [ ] **Step 3: Wire it into the layout**

```astro
---
// src/layouts/BaseLayout.astro — add the import and the props
import SeoHead from '../components/SeoHead.astro';
interface Props {
  locale: Locale; title: string; description?: string; path: string; image?: string;
}
const { locale, title, description, path, image } = Astro.props;
---
```

and inside `<head>`, after `<title>`:

```astro
<SeoHead locale={locale} title={title} description={description} path={path} image={image} />
```

- [ ] **Step 4: Write robots.txt**

```ts
// src/pages/robots.txt.ts
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const sitemapUrl = new URL('sitemap-index.xml', site).href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`, {
    headers: { 'Content-Type': 'text/plain' },
  });
};
```

- [ ] **Step 5: Pass the hero image to OG on event pages**

In `src/pages/[locale]/events/[slug].astro`, compute an absolute image URL and pass it:

```astro
const ogImage = new URL(gallery[0].src, Astro.site).href;
```

and add `image={ogImage}` to the `<BaseLayout>` props. Each event now previews as itself when shared.

- [ ] **Step 6: Verify**

Run: `npm run build`
Expected: `dist/sitemap-index.xml` and `dist/robots.txt` exist. Then:

```bash
grep -c 'hreflang' dist/en/events/20260502/index.html
```

Expected: 4 (three locales plus `x-default`). Confirm every `hreflang` href is absolute and contains `/fratwn/`.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: emit canonical, hreflang, Open Graph, sitemap and robots.txt"
```

---

## Task 12: Legacy redirect stubs, anchor mapping, and the root redirect

**Files:**
- Create: `src/lib/legacy-map.ts`, `src/pages/[...legacy].astro`
- Modify: `src/pages/index.astro`
- Test: `tests/legacy-map.test.ts`

**Interfaces:**
- Consumes: `LOCALES` (Task 3).
- Produces: `LEGACY_PATHS: Record<string, { locale: Locale; path: string }>` mapping every legacy filename to its new home, and `anchorTarget(legacyPath, hash)`.

- [ ] **Step 1: Write the failing test**

```ts
// tests/legacy-map.test.ts
import { describe, it, expect } from 'vitest';
import { LEGACY_PATHS, anchorTarget } from '../src/lib/legacy-map';

describe('LEGACY_PATHS', () => {
  it('maps the Chinese section pages', () => {
    expect(LEGACY_PATHS['Domestic.html']).toEqual({ locale: 'zh-tw', path: 'domestic/' });
    expect(LEGACY_PATHS['International.html']).toEqual({ locale: 'zh-tw', path: 'international/' });
  });

  it('maps the translated section pages to their locale', () => {
    expect(LEGACY_PATHS['DomesticEN.html']).toEqual({ locale: 'en', path: 'domestic/' });
    expect(LEGACY_PATHS['DomesticJP.html']).toEqual({ locale: 'ja', path: 'domestic/' });
  });

  it('maps year archives', () => {
    expect(LEGACY_PATHS['Domestic2019.html']).toEqual({ locale: 'zh-tw', path: 'domestic/2019/' });
    expect(LEGACY_PATHS['International2024.html']).toEqual({ locale: 'zh-tw', path: 'international/2024/' });
  });

  it('maps the one translated archive', () => {
    expect(LEGACY_PATHS['International2020JP.html']).toEqual({ locale: 'ja', path: 'international/2020/' });
  });

  it('maps the standalone pages', () => {
    expect(LEGACY_PATHS['DailyNews.html']).toEqual({ locale: 'zh-tw', path: 'daily-news/' });
    expect(LEGACY_PATHS['LeftorRight.html']).toEqual({ locale: 'zh-tw', path: 'forum/' });
  });

  it('maps every home and about variant', () => {
    expect(LEGACY_PATHS['index.html']).toEqual({ locale: 'zh-tw', path: '' });
    expect(LEGACY_PATHS['indexEN.html']).toEqual({ locale: 'en', path: '' });
    expect(LEGACY_PATHS['AboutJP.html']).toEqual({ locale: 'ja', path: 'about/' });
  });
});

describe('anchorTarget', () => {
  it('maps a date anchor to its event page', () => {
    expect(anchorTarget('Domestic.html', '#20260502')).toEqual({ locale: 'zh-tw', path: 'events/20260502/' });
  });

  it('resolves an irregular legacy id through the alias map', () => {
    // 2026041113 encoded "11–13 April" in the id. The slug is now the start date,
    // and -2 because International.html#20260411 already holds 20260411.
    expect(anchorTarget('Domestic.html', '#2026041113')).toEqual({
      locale: 'zh-tw', path: 'events/20260411-2/',
    });
  });

  it('keeps the deep link whose id is exactly its start date on the unsuffixed slug', () => {
    expect(anchorTarget('International.html', '#20260411')).toEqual({
      locale: 'zh-tw', path: 'events/20260411/',
    });
  });

  it('maps #recent to the section listing, which already leads with the newest event', () => {
    expect(anchorTarget('Domestic.html', '#recent')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });

  it('falls back to the page mapping for an unknown anchor', () => {
    expect(anchorTarget('Domestic.html', '#nonsense')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });

  it('handles a missing hash', () => {
    expect(anchorTarget('Domestic.html', '')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- tests/legacy-map.test.ts`
Expected: FAIL — cannot resolve `../src/lib/legacy-map`.

- [ ] **Step 3: Seed the alias file**

Task 15 regenerates this, but the tests above need it now, and its one entry is
already known from reading the legacy files.

```json
{
  "2026041113": "20260411-2"
}
```

Write that to `src/lib/legacy-aliases.json`.

- [ ] **Step 4: Implement the map**

```ts
// src/lib/legacy-map.ts
import type { Locale } from './locale';
import aliasData from './legacy-aliases.json';

export interface LegacyTarget { locale: Locale; path: string }

/**
 * Legacy id → slug, for ids that are not already their event's start date.
 * Written by scripts/migrate-legacy.mjs. Until that runs, seed the file with
 * `{}`; the one entry expected today is "2026041113": "20260411-2".
 */
export const ALIASES: Record<string, string> = aliasData;

const build = (): Record<string, LegacyTarget> => {
  const m: Record<string, LegacyTarget> = {
    'index.html': { locale: 'zh-tw', path: '' },
    'indexJP.html': { locale: 'ja', path: '' },
    'indexEN.html': { locale: 'en', path: '' },
    'DailyNews.html': { locale: 'zh-tw', path: 'daily-news/' },
    'LeftorRight.html': { locale: 'zh-tw', path: 'forum/' },
    'International2020JP.html': { locale: 'ja', path: 'international/2020/' },
  };

  const sections: Array<[string, string]> = [
    ['Conserve', 'conservative-values/'],
    ['Domestic', 'domestic/'],
    ['International', 'international/'],
    ['About', 'about/'],
  ];
  for (const [file, path] of sections) {
    m[`${file}.html`] = { locale: 'zh-tw', path };
    m[`${file}JP.html`] = { locale: 'ja', path };
    m[`${file}EN.html`] = { locale: 'en', path };
  }

  for (let y = 2018; y <= 2025; y++) m[`Domestic${y}.html`] = { locale: 'zh-tw', path: `domestic/${y}/` };
  for (let y = 2019; y <= 2024; y++) m[`International${y}.html`] = { locale: 'zh-tw', path: `international/${y}/` };

  return m;
};

export const LEGACY_PATHS = build();

/**
 * Legacy anchors are `#YYYYMMDD`-shaped ids, but not uniformly so — `Domestic.html`
 * carries `#2026041113`, a multi-day exercise with the end day baked into the id.
 *
 * Slugs are the start date, so most ids pass straight through. The alias map,
 * generated by the migration script, covers the ones that do not — including the
 * collision where two events share 2026-04-11 and only one can hold `20260411`.
 */
export function anchorTarget(legacyPath: string, hash: string): LegacyTarget {
  const page = LEGACY_PATHS[legacyPath];
  if (!page) throw new Error(`Unmapped legacy path: ${legacyPath}`);

  const id = hash.replace(/^#/, '');
  const aliased = ALIASES[id];
  if (aliased) return { locale: page.locale, path: `events/${aliased}/` };
  if (/^\d{8}$/.test(id)) return { locale: page.locale, path: `events/${id}/` };

  // `#recent` and anything unrecognised land on the section listing, which already
  // leads with the newest event.
  return page;
}
```

`2020news/Z*.html` is deliberately absent — see open question 3 in the spec. Add those entries in Task 15 once their fate is decided.

- [ ] **Step 5: Run the test and confirm it passes**

Run: `npm test -- tests/legacy-map.test.ts`
Expected: PASS, 13 tests.

- [ ] **Step 6: Write the stub route**

```astro
---
// src/pages/[...legacy].astro
import { getRelativeLocaleUrl, getAbsoluteLocaleUrl } from 'astro:i18n';
import { LEGACY_PATHS, ALIASES } from '../lib/legacy-map';

export function getStaticPaths() {
  return Object.entries(LEGACY_PATHS).map(([file, target]) => ({
    params: { legacy: file.replace(/\.html$/, '') },
    props: { file, target },
  }));
}

const { target } = Astro.props;
const dest = getRelativeLocaleUrl(target.locale, target.path);
const canonical = getAbsoluteLocaleUrl(target.locale, target.path);
const base = import.meta.env.BASE_URL;
---
<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="utf-8" />
    <link rel="canonical" href={canonical} />
    <meta http-equiv="refresh" content={`0; url=${dest}`} />
    <title>已搬遷 — 福和會</title>
    <script is:inline define:vars={{ locale: target.locale, base, aliases: ALIASES }}>
      // The one place JavaScript runs, and only on legacy URLs. A fragment is never
      // sent to the server, so the mapping from #YYYYMMDD to an event page can only
      // happen here. Failure mode is the meta-refresh above: the section listing.
      var id = location.hash.replace(/^#/, '');
      var slug = aliases[id] || (/^\d{8}$/.test(id) ? id : null);
      if (slug) location.replace(base + '/' + locale + '/events/' + slug + '/');
    </script>
  </head>
  <body><p>此頁面已搬遷。<a href={dest}>前往新頁面</a></p></body>
</html>
```

The `<a>` in the body is the no-JS, no-meta-refresh fallback.

- [ ] **Step 7: Replace the placeholder home page with the root redirect**

```astro
---
// src/pages/index.astro
import { getRelativeLocaleUrl, getAbsoluteLocaleUrl } from 'astro:i18n';
const dest = getRelativeLocaleUrl('zh-tw', '');
---
<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="utf-8" />
    <link rel="canonical" href={getAbsoluteLocaleUrl('zh-tw', '')} />
    <meta http-equiv="refresh" content={`0; url=${dest}`} />
    <title>福和會</title>
  </head>
  <body><p><a href={dest}>福和會</a></p></body>
</html>
```

A static host cannot issue a 302. Meta-refresh, not JavaScript, so the zero-JS constraint holds.

- [ ] **Step 8: Create the locale home pages the redirect targets**

```astro
---
// src/pages/[locale]/index.astro
import { getCollection } from 'astro:content';
import BaseLayout from '../../layouts/BaseLayout.astro';
import Hero from '../../components/Hero.astro';
import EventCard from '../../components/EventCard.astro';
import { sortNewestFirst } from '../../lib/events';
import { resolveProse } from '../../lib/translation';
import { LOCALES, type Locale } from '../../lib/locale';

export function getStaticPaths() {
  return LOCALES.map((locale) => ({ params: { locale } }));
}

const { locale } = Astro.params as { locale: Locale };

const events = await getCollection('events');
const prose = await getCollection('eventProse');
const proseIds = new Set(prose.map((p) => p.id));
const proseById = new Map(prose.map((p) => [p.id, p]));

const recent = sortNewestFirst(events.map((e) => ({ slug: e.id, data: e.data }))).slice(0, 6);

const images = import.meta.glob<{ default: ImageMetadata }>('../../images/*.jpg');
const loadImage = async (f: string) => (await images[`../../images/${f}`]()).default;

const cards = await Promise.all(
  recent.map(async (e) => {
    const r = resolveProse(e.slug, locale, proseIds, (id) => proseById.get(id)?.data.translation);
    return { ...e, resolved: r, prose: proseById.get(r.entryId)!.data, heroImage: await loadImage(e.data.hero) };
  }),
);
const lead = cards[0];
---
<BaseLayout locale={locale} title="福和會" path="">
  {lead && (
    <Hero
      locale={locale} slug={lead.slug} title={lead.prose.title}
      date={lead.data.date} dateEnd={lead.data.dateEnd}
      photoCount={lead.data.gallery.length} image={lead.heroImage}
      lang={lead.resolved.state === 'fallback' ? lead.resolved.lang : undefined}
    />
  )}
  <div class="listing">
    {cards.slice(1).map((c) => (
      <EventCard
        locale={locale} slug={c.slug} data={c.data} prose={c.prose}
        state={c.resolved.state} lang={c.resolved.lang} heroImage={c.heroImage}
      />
    ))}
  </div>
</BaseLayout>
```

- [ ] **Step 9: Verify**

Run: `npm run build`
Expected: `dist/Domestic/index.html`, `dist/DomesticEN/index.html`, `dist/Domestic2019/index.html` … all exist, each with a canonical link and meta-refresh. Confirm:

```bash
ls dist | head -30
grep -l 'http-equiv="refresh"' dist/*/index.html | wc -l
```

Expected: **32** stubs — 3 home (zh-tw/ja/en) + 12 section (4 sections × 3 locales)
+ 8 Domestic years (2018–2025) + 6 International years (2019–2024)
+ 1 `International2020JP` + 2 standalone (`DailyNews`, `LeftorRight`). The count
must equal `Object.keys(LEGACY_PATHS).length`; assert that rather than eyeballing it.

**Note the trailing-slash mismatch:** legacy URLs end in `.html`, and this route emits `dist/Domestic/index.html`, which serves at `/fratwn/Domestic/` — not `/fratwn/Domestic.html`. GitHub Pages will **not** serve the old `.html` URL. If preserving the literal `.html` URL matters, set `build: { format: 'file' }` for these routes or emit them via an endpoint that writes `Domestic.html` directly. **Resolve this before marking the task done** — spec §7 requires every legacy path to survive, and `/Domestic.html` is the actual inbound URL.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: preserve legacy URLs and anchors with generated redirect stubs"
```

---

## Task 13: Image preparation script

**Files:**
- Create: `scripts/prepare-images.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: `docs/legacy-asset-inventory.tsv` (filename → bytes → status, measured 2026-08-10).
- Produces: `src/images/*.jpg` — committed derivatives at longest edge 1600 px, quality 80.

- [ ] **Step 1: Write the script**

```js
// scripts/prepare-images.mjs
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const SRC = 'https://www.fratwn.org/images';
const OUT = 'src/images';
const MAX_EDGE = 1600;
const QUALITY = 80;
const CONCURRENCY = 6;

const inventory = await readFile('docs/legacy-asset-inventory.tsv', 'utf8');
const files = inventory
  .split('\n')
  .map((l) => l.split('\t'))
  .filter(([name, , status]) => status === '200' && /\.(jpe?g|png)$/i.test(name ?? ''))
  .map(([name]) => name);

await mkdir(OUT, { recursive: true });

let done = 0, skipped = 0, failed = [];

async function one(name) {
  const out = join(OUT, name);
  // Resumable: an existing derivative is never refetched, so a partial run continues.
  try { await access(out); skipped++; return; } catch {}

  const res = await fetch(`${SRC}/${name}`);
  if (!res.ok) { failed.push([name, res.status]); return; }

  const buf = Buffer.from(await res.arrayBuffer());
  await sharp(buf)
    .rotate()                                   // honour EXIF orientation before resizing
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: QUALITY, mozjpeg: true })
    .toFile(out);
  done++;
}

const queue = [...files];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const name = queue.shift();
      try { await one(name); } catch (e) { failed.push([name, String(e)]); }
    }
  }),
);

console.log(`converted ${done}, skipped ${skipped}, failed ${failed.length}`);
for (const [name, why] of failed) console.log(`  FAIL ${name} ${why}`);
```

`.rotate()` before resize is not optional: without it, EXIF-rotated phone photos come out sideways once the orientation tag is stripped.

The audit records **five references that will fail**: four `_____.jpg`-style placeholders inside HTML comments, and `FRAregulation2020.pdf` which returns 403. Those are expected, not errors.

- [ ] **Step 2: Add sharp and the script entry**

```bash
npm install --save-dev sharp
```

```json
"scripts": { "images": "node scripts/prepare-images.mjs" }
```

- [ ] **Step 3: Dry-run on a small slice**

Before fetching ~1,100 files, verify on ten:

```bash
head -12 docs/legacy-asset-inventory.tsv > /tmp/slice.tsv
# temporarily point the script at /tmp/slice.tsv, run it, inspect output
node scripts/prepare-images.mjs
```

Expected: files appear in `src/images/`, each ≤ 1600 px on its longest edge and a few hundred KB. Check one with `sharp` or `sips -g pixelWidth -g pixelHeight src/images/<file>`.

- [ ] **Step 4: Full run and measure**

```bash
npm run images
du -sh src/images
```

Expected: **220–275 MB** per the spec estimate. **If it materially exceeds 400 MB, stop and report** — acceptance criterion 7 caps the repository at 400 MB, and the remedy is lowering `MAX_EDGE` or `QUALITY`, not committing anyway.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add image preparation script and committed web-sized derivatives"
```

Note this commit is large. It is a one-off; the script is deterministic, so a future quality change regenerates rather than re-commits on top.

---

## Task 14: Legacy content migration script

**Files:**
- Create: `scripts/migrate-legacy.mjs`
- Test: `tests/migrate.test.ts`

**Interfaces:**
- Consumes: `legacy/*.html`.
- Produces: `src/content/events/<slug>/{event.yaml,zh-tw.md,ja.md,en.md}` and `docs/migration-report.md`.

**What the legacy HTML actually looks like** — verified by reading `legacy/Domestic.html`:

```html
<div id="20260502"><p class="title" style="line-height:120%;">數位平台反詐欺治理國是論壇</p>
<article style="width: 40%;float: left;padding: 10px; margin-right:30px;">
  <b>2026年05月02日<br></b>
  <p>body paragraph</p>
  <p>body paragraph</p>
  <a target="_blank" href="https://…" target="_blank"><p>直播連結·上</p></a>
</article>
<img src="images/20260502_01.jpg" alt="…" style="…float: left;"/>
<a href="images/20260502_02.jpg" target="_blank"><img src="images/20260502_02.jpg" alt="…" class="thumbnail" style="width:220px;"/></a>
…
</div>
```

Four facts that shape the parser, each observed directly:

1. **Every event appears more than once.** `Domestic.html` contains 12 `<p class="title">` blocks but only 5 real events plus one commented-out placeholder. The duplication is the desktop/mobile pair — and it is **not a clean factor of two**: `Domestic2024.html` has 11 blocks (an odd number), `DomesticEN.html` has 4 with no duplication at all.
2. **The copies have already drifted.** In `Domestic.html` the same event's title is `…台灣的抉擇」曹興誠講座` at line 95 and `…台灣的抉擇」<br>曹興誠講座` at line 373. This is the documented failure mode, observed.
3. **Placeholder blocks live inside HTML comments** — `<!--■■■ <div id="2026____"> … -->`. A regex-based parser that does not strip comments will import them as events.
4. **Ids are not uniformly `YYYYMMDD`** — `id="2026041113"` encodes a multi-day exercise. Ids are preserved verbatim as slugs.

- [ ] **Step 1: Write the failing parser test**

```ts
// tests/migrate.test.ts
import { describe, it, expect } from 'vitest';
import {
  parseEvents, parseChineseDate, parseChineseDates, assignSlugs,
} from '../scripts/migrate-legacy.mjs';

describe('assignSlugs', () => {
  // The real collision: both start 2026-04-11, in different sections and files.
  const corpus = () => [
    { legacyId: '2026041113', section: 'domestic', date: '2026-04-11', title: '福和會2026民防聯合演訓' },
    { legacyId: '20260411', section: 'international', date: '2026-04-11', title: '「民主之盾」論壇' },
    { legacyId: null, section: 'domestic', date: '2025-07-04', title: '甲活動' },
    { legacyId: null, section: 'domestic', date: '2025-07-04', title: '乙活動' },
  ];

  it('lets the event whose legacy id is its start date keep the unsuffixed slug', () => {
    const events = corpus();
    assignSlugs(events);
    // International.html#20260411 is a real inbound deep link. If this ever flips,
    // that link silently lands on the wrong event.
    expect(events.find((e) => e.legacyId === '20260411').slug).toBe('20260411');
  });

  it('suffixes the other same-day event and records an alias for it', () => {
    const events = corpus();
    const aliases = assignSlugs(events);
    expect(events.find((e) => e.legacyId === '2026041113').slug).toBe('20260411-2');
    expect(aliases).toEqual({ '2026041113': '20260411-2' });
  });

  it('records no alias when every legacy id is already its start date', () => {
    const events = [{ legacyId: '20260502', section: 'domestic', date: '2026-05-02', title: 'x' }];
    expect(assignSlugs(events)).toEqual({});
  });

  it('assigns the same slugs regardless of input order', () => {
    const fingerprint = (evs) =>
      evs.slice().sort((a, b) => a.title.localeCompare(b.title))
        .map((e) => `${e.title}=${e.slug}`).join('|');

    const forward = corpus();
    const backward = corpus().reverse();
    assignSlugs(forward);
    assignSlugs(backward);
    expect(fingerprint(backward)).toBe(fingerprint(forward));
  });
});

describe('parseChineseDate', () => {
  it('parses a zero-padded date', () => {
    expect(parseChineseDate('2026年05月02日')).toBe('2026-05-02');
  });
  it('parses an unpadded date', () => {
    expect(parseChineseDate('2025年3月7日')).toBe('2025-03-07');
  });
  it('returns null when there is no date', () => {
    expect(parseChineseDate('近期舉辦')).toBeNull();
  });
});

// Range forms taken verbatim from the legacy files.
describe('parseChineseDates', () => {
  it('returns no end for a single date', () => {
    expect(parseChineseDates('2026年05月02日')).toEqual({ date: '2026-05-02', dateEnd: null });
  });

  it('parses a tilde range with both years written out', () => {
    expect(parseChineseDates('2019年2月27日~2019年3月2日')).toEqual({
      date: '2019-02-27', dateEnd: '2019-03-02',
    });
  });

  it('parses a 、 range', () => {
    expect(parseChineseDates('2019年8月31日、2019年9月1日')).toEqual({
      date: '2019-08-31', dateEnd: '2019-09-01',
    });
  });

  it('parses a 至 range whose end omits the year', () => {
    expect(parseChineseDates('2019年2月17日 至3月2日')).toEqual({
      date: '2019-02-17', dateEnd: '2019-03-02',
    });
  });

  it('parses a range whose end omits both year and month', () => {
    expect(parseChineseDates('2026年4月11日至13日')).toEqual({
      date: '2026-04-11', dateEnd: '2026-04-13',
    });
  });

  // The compact form, where 日 appears only once after the second day. All five
  // of these are real lines from the legacy files, and an earlier draft of the
  // regex matched none of them — silently dropping the events as undated.
  it.each([
    ['2026年04月11-13日', '2026-04-11', '2026-04-13'],
    ['2021年3月27~28日', '2021-03-27', '2021-03-28'],
    ['2023年8月24~28日', '2023-08-24', '2023-08-28'],
    ['2025年4月26-27日', '2025-04-26', '2025-04-27'],
    ['2021年3月27、28兩日', '2021-03-27', '2021-03-28'],
  ])('parses the compact range %s', (text, date, dateEnd) => {
    expect(parseChineseDates(text)).toEqual({ date, dateEnd });
  });

  it('does not mistake a trailing time for an end date', () => {
    expect(parseChineseDates('2019年8月31日 11:30')).toEqual({
      date: '2019-08-31', dateEnd: null,
    });
  });

  it('ignores a later date that is not adjacent to the first', () => {
    expect(parseChineseDates('2019年8月31日兩日，邀集亞太各國於2020年1月1日再度集會')).toEqual({
      date: '2019-08-31', dateEnd: null,
    });
  });

  it('drops an end that is not after the start', () => {
    expect(parseChineseDates('2019年8月31日~2019年8月31日')).toEqual({
      date: '2019-08-31', dateEnd: null,
    });
  });
});

const html = `
<div class="comming" id="recent">近期舉辦</div>
<!--■■■
<div id="2026____"><p class="title">______________</p>
<article><b>2026年_月_日<br></b><p></p></article></div>
-->
<div id="20260502"><p class="title" style="line-height:120%;">數位平台反詐欺治理國是論壇</p>
<article><b>2026年05月02日<br></b>
<p>第一段。</p><p>第二段。</p>
<a target="_blank" href="https://example.com/a"><p>自由時報</p></a>
</article>
<img src="images/20260502_01.jpg" alt="x" style="float: left;"/>
<a href="images/20260502_02.jpg"><img src="images/20260502_02.jpg" class="thumbnail"/></a>
</div>
<div id="20260502"><p class="title">數位平台反詐欺治理國是論壇</p>
<article><b>2026年05月02日<br></b><p>第一段。</p></article>
<img src="images/20260502_01.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents', () => {
  const events = parseEvents(html, 'domestic');

  it('skips blocks inside HTML comments', () => {
    expect(events.find((e) => e.slug.includes('____'))).toBeUndefined();
  });

  it('deduplicates the desktop/mobile copies', () => {
    expect(events).toHaveLength(1);
  });

  it('keeps the first occurrence', () => {
    expect(events[0].body).toContain('第二段。');
  });

  it('reports drift between copies', () => {
    expect(events[0].drift).toBe(true);
  });

  it('derives the slug from the start date, not the legacy id', () => {
    expect(events[0].slug).toBe('20260502');
    expect(events[0].legacyId).toBe('20260502');
  });

  it('extracts the date', () => {
    expect(events[0].date).toBe('2026-05-02');
  });

  it('extracts the title', () => {
    expect(events[0].title).toBe('數位平台反詐欺治理國是論壇');
  });

  it('extracts the hero as the non-thumbnail image', () => {
    expect(events[0].hero).toBe('20260502_01.jpg');
  });

  it('puts the hero first in the gallery, then thumbnails in order', () => {
    expect(events[0].gallery).toEqual(['20260502_01.jpg', '20260502_02.jpg']);
  });

  it('extracts external links with their label as source', () => {
    expect(events[0].links).toEqual([{ url: 'https://example.com/a', source: '自由時報' }]);
  });

  it('does not treat gallery anchors as report links', () => {
    expect(events[0].links.every((l) => !l.url.includes('images/'))).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- tests/migrate.test.ts`
Expected: FAIL — cannot resolve `../scripts/migrate-legacy.mjs`.

- [ ] **Step 3: Implement the parser**

```js
// scripts/migrate-legacy.mjs
import { parseHTML } from 'linkedom';

const iso = (y, m, d) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const RANGE_SEP = '[~～\\-–—、和及至到]';

/**
 * A date, optionally with a compact same-month end day: the source writes
 * "2026年04月11-13日", "2021年3月27~28日", "2023年8月24~28日", "2025年4月26-27日"
 * and "2021年3月27、28兩日" — note 日 appears only once, after the second day.
 *
 * An earlier draft required 日 immediately after the first day. That silently
 * dropped all five of those events, because the regex simply did not match and
 * the block was skipped as undated. The optional group is what prevents that.
 */
const FULL_DATE = new RegExp(
  `(\\d{4})年\\s*(\\d{1,2})月\\s*(\\d{1,2})(?:\\s*${RANGE_SEP}\\s*(\\d{1,2}))?\\s*日`,
);

/**
 * An end date, if one follows immediately. The end may omit the year, or the year
 * and the month: the source writes "2019年2月27日~2019年3月2日", "2019年2月17日 至3月2日"
 * and "2026年4月11日至13日".
 *
 * Anchored with ^ against the text *after* the first date, so a date mentioned
 * later in the prose is never mistaken for the end of the event.
 */
const TRAILING_END = new RegExp(
  `^[\\s${RANGE_SEP.slice(1, -1)}]+(?:(\\d{4})年\\s*)?(?:(\\d{1,2})月\\s*)?(\\d{1,2})日`,
);

export function parseChineseDate(text) {
  const m = text?.match(FULL_DATE);
  return m ? iso(m[1], m[2], m[3]) : null;
}

export function parseChineseDates(text) {
  const m = text?.match(FULL_DATE);
  if (!m) return null;

  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = iso(y, mo, d);

  const forward = (end) => (end && end > date ? end : null);

  // Compact form: "2026年04月11-13日" — the end day rides inside the same match.
  if (m[4]) return { date, dateEnd: forward(iso(y, mo, Number(m[4]))) };

  // Expanded form: "2019年2月27日~2019年3月2日", "2019年2月17日 至3月2日".
  const tail = text.slice(m.index + m[0].length);
  const e = tail.match(TRAILING_END);
  if (!e) return { date, dateEnd: null };

  const endY = e[1] ? Number(e[1]) : y;
  const endM = e[2] ? Number(e[2]) : mo;
  return { date, dateEnd: forward(iso(endY, endM, Number(e[3]))) };
}

const stripComments = (html) => html.replace(/<!--[\s\S]*?-->/g, '');

const imageName = (src) => src?.split('/').pop() ?? null;

function parseOne(block, section) {
  const titleEl = block.querySelector('p.title');
  if (!titleEl) return null;
  const title = titleEl.textContent.trim();
  if (!title || /^_+$/.test(title)) return null;

  const article = block.querySelector('article');
  const dates = parseChineseDates(article?.querySelector('b')?.textContent ?? '');
  if (!dates) return null;
  const { date, dateEnd } = dates;

  const body = [...(article?.querySelectorAll('p') ?? [])]
    .map((p) => p.textContent.trim())
    .filter(Boolean);

  // Report links: anchors inside <article>, excluding gallery anchors.
  const links = [...(article?.querySelectorAll('a[href]') ?? [])]
    .filter((a) => /^https?:/i.test(a.getAttribute('href')))
    .map((a) => ({ url: a.getAttribute('href'), source: a.textContent.trim() }))
    .filter((l) => l.source);

  // Hero: the img that is NOT class="thumbnail".
  const imgs = [...block.querySelectorAll('img')];
  const hero = imageName(
    imgs.find((i) => !i.classList.contains('thumbnail'))?.getAttribute('src'),
  );
  const thumbs = imgs
    .filter((i) => i.classList.contains('thumbnail'))
    .map((i) => imageName(i.getAttribute('src')));

  const gallery = [...new Set([hero, ...thumbs].filter(Boolean))];
  if (gallery.length === 0) return null;

  return {
    legacyId: block.getAttribute('id') || null,
    slug: null,          // assigned by assignSlugs, which needs the whole set
    section, date, dateEnd, title,
    body: body.join('\n\n'),
    links, hero, gallery,
    drift: false,
  };
}

export function parseEvents(html, section) {
  const { document } = parseHTML(`<body>${stripComments(html)}</body>`);

  // Blocks are <div id="…"> wrappers where present; otherwise the nearest
  // ancestor of a p.title.
  const blocks = [...document.querySelectorAll('div')].filter((d) => d.querySelector(':scope > p.title'));

  const byKey = new Map();
  for (const block of blocks) {
    const ev = parseOne(block, section);
    if (!ev) continue;
    const key = ev.legacyId ?? `${ev.date}::${ev.title}`;
    const seen = byKey.get(key);
    if (!seen) {
      byKey.set(key, ev);
    } else if (seen.body !== ev.body || seen.title !== ev.title) {
      // Keep the first occurrence, flag the disagreement for a human.
      seen.drift = true;
    }
  }

  return [...byKey.values()];
}

/**
 * Assign slugs across the whole corpus. Must run once over every event, not
 * per file, because collisions cross section boundaries: 「民主之盾」論壇 lives in
 * International.html as id="20260411" and 民防聯合演訓 lives in Domestic.html as
 * id="2026041113" — different files, same start date.
 *
 * Rule 1: an event whose legacy id is exactly its start date keeps that slug.
 *   This is not cosmetic. International.html#20260411 is a real inbound deep
 *   link, and giving that slug to the other event would break it.
 * Rule 2: everything else takes -2, -3 …, ordered by section then title, so the
 *   assignment is stable across runs instead of depending on traversal order.
 */
export function assignSlugs(events) {
  const byDate = new Map();
  for (const ev of events) {
    const base = ev.date.replaceAll('-', '');
    if (!byDate.has(base)) byDate.set(base, []);
    byDate.get(base).push(ev);
  }

  const aliases = {};
  for (const [base, group] of byDate) {
    const exact = group.filter((e) => e.legacyId === base);
    const rest = group
      .filter((e) => e.legacyId !== base)
      .sort((a, b) => a.section.localeCompare(b.section) || a.title.localeCompare(b.title));

    let n = 1;
    for (const ev of [...exact, ...rest]) {
      ev.slug = n === 1 ? base : `${base}-${n}`;
      n++;
      // Record an alias for any legacy id that is not already the slug, so the
      // redirect stubs can still resolve #2026041113.
      if (ev.legacyId && ev.legacyId !== ev.slug) aliases[ev.legacyId] = ev.slug;
    }
  }
  return aliases;
}
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npm test -- tests/migrate.test.ts`
Expected: PASS, 31 tests. If `:scope > p.title` is unsupported by linkedom, select `div[id]` plus divs whose first element child is `p.title`; adjust the test only if the selector, not the behaviour, changes.

- [ ] **Step 5: Add the writer and reconciliation report**

```js
// append to scripts/migrate-legacy.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SOURCES = [
  ['legacy/Domestic.html', 'domestic', 'zh-tw'],
  ['legacy/DomesticEN.html', 'domestic', 'en'],
  ['legacy/DomesticJP.html', 'domestic', 'ja'],
  ['legacy/International.html', 'international', 'zh-tw'],
  ['legacy/InternationalEN.html', 'international', 'en'],
  ['legacy/InternationalJP.html', 'international', 'ja'],
  ...Array.from({ length: 8 }, (_, i) => [`legacy/Domestic${2018 + i}.html`, 'domestic', 'zh-tw']),
  ...Array.from({ length: 6 }, (_, i) => [`legacy/International${2019 + i}.html`, 'international', 'zh-tw']),
  ['legacy/International2020JP.html', 'international', 'ja'],
];

const yamlEscape = (s) => (/[:#\-?[\]{},&*!|>'"%@`]/.test(s) ? JSON.stringify(s) : s);

export async function migrate() {
  const report = [];
  const parsed = [];

  // Pass 1: parse every source. Slugs are not assigned yet, because collisions
  // cross file boundaries and can only be resolved with the whole corpus in hand.
  for (const [file, section, locale] of SOURCES) {
    let html;
    try { html = await readFile(file, 'utf8'); }
    catch { report.push(`- MISSING SOURCE \`${file}\``); continue; }

    const events = parseEvents(html, section);
    report.push(`- \`${file}\` → ${events.length} events (${locale})`);
    for (const ev of events) parsed.push({ ev, locale });
  }

  // Pass 2: assign slugs from the Chinese corpus, which is the canonical one —
  // every event has zh-tw prose, and it is what other locales fall back to.
  const canonical = parsed.filter((p) => p.locale === 'zh-tw').map((p) => p.ev);
  const aliases = assignSlugs(canonical);

  // Pass 3: attach translations. legacyId is the only reliable cross-locale link,
  // since titles differ by definition; un-anchored events fall back to
  // section+date, which is ambiguous only when two same-day events in one section
  // both lack ids. That case is reported rather than guessed.
  const bySlug = new Map();
  for (const ev of canonical) {
    bySlug.set(ev.slug, { data: ev, prose: { 'zh-tw': { title: ev.title, body: ev.body, drift: ev.drift } } });
  }

  const byLegacyId = new Map(canonical.filter((e) => e.legacyId).map((e) => [e.legacyId, e]));
  const bySectionDate = new Map();
  for (const e of canonical) {
    const k = `${e.section}::${e.date}`;
    bySectionDate.set(k, (bySectionDate.get(k) ?? []).concat(e));
  }

  const unmatched = [];
  for (const { ev, locale } of parsed) {
    if (locale === 'zh-tw') continue;
    const sameDay = bySectionDate.get(`${ev.section}::${ev.date}`) ?? [];
    const match =
      (ev.legacyId && byLegacyId.get(ev.legacyId)) ||
      (sameDay.length === 1 ? sameDay[0] : null);

    if (!match) { unmatched.push({ ev, locale }); continue; }
    bySlug.get(match.slug).prose[locale] = { title: ev.title, body: ev.body, drift: ev.drift };
  }

  for (const [slug, { data, prose }] of bySlug) {
    const dir = `src/content/events/${slug}`;
    await mkdir(dir, { recursive: true });

    const yaml = [
      // Quotes are mandatory. YAML 1.1 implicit typing resolves an unquoted
      // YYYY-MM-DD scalar to a native timestamp, so js-yaml hands Astro a Date
      // object and eventSchema — which rejects Date by design — fails the entry.
      `date: "${data.date}"`,
      ...(data.dateEnd ? [`dateEnd: "${data.dateEnd}"`] : []),
      `section: ${data.section}`,
      `hero: ${data.hero}`,
      'gallery:',
      ...data.gallery.map((g) => `  - ${g}`),
      ...(data.links.length
        ? ['links:', ...data.links.flatMap((l) => [`  - url: ${l.url}`, `    source: ${yamlEscape(l.source)}`])]
        : []),
      '',
    ].join('\n');
    await writeFile(`${dir}/event.yaml`, yaml);

    for (const [locale, p] of Object.entries(prose)) {
      const summary = p.body.split('\n\n')[0]?.slice(0, 80) ?? '';
      const md = [
        '---',
        `title: ${yamlEscape(p.title)}`,
        summary ? `summary: ${yamlEscape(summary)}` : '',
        'translation: human',
        '---',
        '',
        p.body,
        '',
      ].filter((l) => l !== '').join('\n');
      await writeFile(`${dir}/${locale}.md`, md);
    }
  }

  // The alias map is consumed by src/lib/legacy-map.ts so #2026041113 still resolves.
  await writeFile('src/lib/legacy-aliases.json', JSON.stringify(aliases, null, 2) + '\n');

  const drifted = [...bySlug.entries()].filter(([, v]) => Object.values(v.prose).some((p) => p.drift));
  const lines = [
    '# Migration report', '',
    `Generated from ${SOURCES.length} legacy files.`, '',
    `**Events written: ${bySlug.size}**`, '',
    '## Per-source counts', '', ...report, '',
    '## Legacy id aliases', '',
    Object.keys(aliases).length
      ? Object.entries(aliases).map(([k, v]) => `- \`#${k}\` → \`${v}\``).join('\n')
      : '_None — every legacy id was already its start date._',
    '',
    '## Translations that could not be matched to a Chinese event', '',
    unmatched.length
      ? unmatched.map(({ ev, locale }) => `- ${locale} \`${ev.date}\` "${ev.title}" — no anchor id and more than one same-day event in ${ev.section}. Match it by hand.`).join('\n')
      : '_None._',
    '',
    '## Events whose duplicate copies disagreed', '',
    drifted.length
      ? drifted.map(([s]) => `- \`${s}\` — the desktop and mobile copies differ; the first was kept. Check it.`).join('\n')
      : '_None._',
    '',
  ];
  await writeFile('docs/migration-report.md', lines.join('\n'));
  console.log(
    `wrote ${bySlug.size} events; ${drifted.length} drifted, ${unmatched.length} unmatched translations`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) await migrate();
```

- [ ] **Step 6: Commit the script without running it**

```bash
git add scripts/migrate-legacy.mjs tests/migrate.test.ts
git commit -m "feat: add legacy HTML migration parser with drift detection"
```

Running it is Task 15, so the parser can be reviewed before it writes ~100 directories.

---

## Task 15: Run the migration and reconcile

**Files:**
- Create: `src/content/events/**` (generated), `docs/migration-report.md`
- Modify: `src/lib/legacy-map.ts` (add `2020news/` entries once decided)

- [ ] **Step 1: Remove the fixtures**

```bash
rm -rf src/content/events/20260502 src/content/events/20260117
```

They are superseded by real data and would otherwise collide.

- [ ] **Step 2: Run the migration**

```bash
node scripts/migrate-legacy.mjs
cat docs/migration-report.md
```

- [ ] **Step 3: Build and fix schema failures**

Run: `npm run build`

Every failure names an entry. Expect and fix:

- Events whose gallery references an image absent from `src/images/` (Task 13 skipped 403s). Remove the missing filename from `gallery`; if it was the hero, promote the next image.
- Events with no date, which the parser drops — confirm against the legacy file that they were placeholders, not real.
- YAML quoting failures on titles containing `:` or `「」`.

- [ ] **Step 4: Reconcile the counts**

The audit's per-page `<p class="title">` counts are **not** the target — they count duplicated copies. Compare instead:

```bash
ls src/content/events | wc -l
grep -c '^- `legacy/' docs/migration-report.md
```

For each source file, open the legacy HTML and count **distinct** `id=` values plus any un-anchored title blocks, and check that against the report. Investigate any discrepancy before proceeding. Record the true totals in `docs/migration-report.md`.

**Report the real event count.** The audit's "~210 entries" counts duplicates; the true figure is expected to be materially lower, plausibly near half.

- [ ] **Step 5: Check the regenerated alias map and the collision**

The migration rewrites `src/lib/legacy-aliases.json`. Confirm it still contains
`"2026041113": "20260411-2"` — and if it now contains entries the seeded file did
not, read each one, since a new alias means a legacy id that is not its start date.

Then verify the collision resolved the way the deep link requires:

```bash
ls src/content/events | grep 20260411
grep -l '民主之盾' src/content/events/20260411*/zh-tw.md
```

Expected: `20260411` holds 「民主之盾」論壇 (the one whose legacy id *was* its start
date, and the target of the real inbound link `International.html#20260411`), and
`20260411-2` holds 民防聯合演訓 with `dateEnd: 2026-04-13`. **If they are the other
way round, that inbound link is broken** — fix the ordering in `assignSlugs`
before continuing.

- [ ] **Step 6: Review the drift list**

Every event in the report's drift section had two copies that disagreed. Open each in `legacy/` and confirm the kept copy is the better one. This is the only step where a human judgement cannot be automated.

- [ ] **Step 7: Decide the `2020news/` orphans**

Spec open question 3. Inspect:

```bash
ls legacy/2020news/
grep -l '<p class="title"' legacy/2020news/*.html
```

If they are datable events, add them to `SOURCES` and re-run. If not, add them as `pages` entries and extend `LEGACY_PATHS`. Either way they must be reachable — decision 4 says migrate everything.

- [ ] **Step 8: Migrate the static page content**

`About.html`, `Conserve.html`, `DailyNews.html`, `LeftorRight.html` and their EN/JP variants replace the placeholders from Task 10. Convert prose to Markdown by hand or extend the script; there are 12 files, so hand conversion is reasonable.

- [ ] **Step 9: Full verification**

Run: `npm test && npm run build && npm run test:tz`
Expected: all green. Then confirm in `npx astro preview`:

- 更早 now appears on `/fratwn/zh-tw/domestic/`, since there are nine year entries.
- The mobile dropdown lists every year individually.
- An EN year archive shows Chinese fallback cards with the notice.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: migrate all legacy event and page content"
```

---

## Task 16: Deployment

**Files:**
- Create: `.github/workflows/deploy.yml`

- [ ] **Step 1: Write the workflow**

```yaml
name: Deploy to GitHub Pages

on:
  push: { branches: [main] }
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22.12.0'
          cache: npm

      # Astro caches image derivatives here. CI does NOT preserve it by default,
      # so without this every build re-encodes ~7,700 derivatives from scratch.
      - uses: actions/cache@v4
        with:
          path: node_modules/.astro
          key: astro-assets-${{ hashFiles('src/images/**') }}
          restore-keys: astro-assets-

      - run: npm ci
      - run: npm test
      # Both timezone directions; see the test:tz note in Task 1.
      - run: npm run test:tz
      - run: npm run build

      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

`npm test` runs before `npm run build`, so a broken helper fails the deploy rather than shipping.

- [ ] **Step 2: Enable Pages and push**

In the repository settings, set Pages source to **GitHub Actions**. Then:

```bash
git add -A
git commit -m "ci: build and deploy to GitHub Pages"
git push -u origin main
```

- [ ] **Step 3: Verify the deployed site**

Open the deployment URL and check:

- `/fratwn/` redirects to `/fratwn/zh-tw/`.
- `_astro/` CSS and images load. **If they 404, the `.nojekyll` risk from spec §13 has materialised** — add an empty `public/.nojekyll` and redeploy.
- A legacy stub such as `/fratwn/Domestic/` redirects correctly, and `/fratwn/Domestic/#20260502` lands on the event page.
- View source on a listing page: no `<script>` tag.
- On a phone or a narrow window, the ☰ menu and the year dropdown work with JavaScript disabled.

- [ ] **Step 4: Measure and record**

```bash
du -sh .git src/images dist
```

Record the figures against acceptance criterion 7 (repository under 400 MB) in `docs/migration-report.md`, then commit.

- [ ] **Step 5: Hand over**

Post the preview URL for the organisation's owner, along with the open questions still unresolved — the Elfsight embed, `FRAregulation2020.pdf`, and whether the AI-translation state should be populated (spec §12, decision 12).

---

## Self-review

**Spec coverage.** Every numbered section maps to a task: §3 stack → Task 1; §4 layout → Tasks 1, 2; §5 content model → Tasks 2, 4; §6 routing → Tasks 8, 9, 10, 12; §7 legacy URLs → Task 12; §8 images → Tasks 13, 9; §9 visual → Tasks 6, 7, 8, 9; §10 responsive → Tasks 6, 8; §11 a11y/SEO → Task 11; §14 acceptance criteria → Tasks 15, 16.

**Two spec items deliberately not implemented, both flagged in place:** the `2020news/` orphans (Task 15 Step 6 resolves them) and About's possible internal structure (Task 10 opens with a check that stops the task if it turns out to need a schema).

**Five things this plan discovered that the spec did not know**, all now written into it:

1. Legacy pages contain each event more than once, inconsistently — so the audit's counts cannot be an acceptance target, and the true event count is unknown until Task 15 runs.
2. Legacy ids are not uniformly `YYYYMMDD` (`2026041113`), and 29 of 30 already are.
3. Placeholder events live inside HTML comments and must be stripped before parsing.
4. **Five multi-day events use a compact date form** — `2026年04月11-13日`, `2021年3月27~28日`, `2023年8月24~28日`, `2025年4月26-27日`, `2021年3月27、28兩日` — where `日` appears only after the *second* day. The first draft of `FULL_DATE` matched none of them, so all five would have been silently dropped as undated. Verified fixed against all 14 real date shapes.
5. **Start-date slugs create exactly one collision.** `International.html#20260411` (「民主之盾」論壇) and `Domestic.html#2026041113` (民防聯合演訓, 11–13 April) both start 2026-04-11. The first keeps `20260411` because it is a real inbound deep link; the second becomes `20260411-2` and gains an alias entry.

**One unresolved risk I could not close from here**, called out at Task 12 Step 8: the stub route emits `dist/Domestic/index.html`, which serves at `/Domestic/`, but the real inbound URL is `/Domestic.html`. Preserving the literal `.html` path needs `build.format` handling, and the task says so rather than assuming it works.

**Date handling.** Event dates are calendar dates, not instants: no time, no
timezone, never converted to the viewer's timezone. `2026-05-02` is the Taipei
calendar date because that is what the source says, and the event did not happen
on May 1 for a reader in California. Only the *language* varies by locale.
`Date.UTC(...)` paired with `timeZone: 'UTC'` is a deliberate no-op round trip
that guarantees the stored string is the displayed one — both halves are required,
and `npm run test:tz` fails if either is removed. Multi-day events add an optional
display-only `dateEnd`; `date` remains the sole ordering key.

**Type consistency.** `resolveProse` returns `{state, locale, lang, entryId}` and every caller destructures exactly those. `buildYearNav` returns `{tabs, collapsed}` and `YearNav.astro` uses both. `LoadedEvent` is `{slug, data}` throughout. `EventCard` props match every call site in Tasks 8 and 12.
