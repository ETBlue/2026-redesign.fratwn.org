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

/**
 * One of the 8 statement pages the old site served at `2020news/Z*.html`.
 *
 * An article is one piece of writing; an event is something 福和會 did
 * (decision 21). So an article has no section, no date range and no gallery —
 * `images` is the short list of illustrations that sat inside its prose, in
 * the order they appeared.
 *
 * Language-neutral fields only, the same split decision 8 made for events. The
 * title, the prose and the signature line live in zh-tw.md. All eight are
 * Traditional Chinese only, so the other two locales fall back, exactly as an
 * untranslated event does.
 */
export const articleSchema = z.object({
  date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD'),
  // The title half of the URL, without the date prefix (decision 22). Empty
  // until Task 4: the slugs are machine-translated from the Chinese titles and
  // the owner reviews them before they are frozen. While it is empty the route
  // is the date alone.
  slug: z
    .string()
    .regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lower-case a-z, 0-9 and single hyphens')
    .max(40, 'slug must be at most 40 characters')
    .default(''),
  images: z.array(z.string()).default([]),
});

/**
 * An article's prose. Same shape as an event's, plus the signature line the
 * legacy page printed under the text — "福和會，2021年1月21日", or on the one
 * signed piece the author's name and their own date, which is two days earlier
 * than the filename's. It is the only place a signed article names its author,
 * so it is kept verbatim rather than rebuilt from `date`.
 */
export const articleProseSchema = proseSchema.extend({
  byline: z.string().min(1).optional(),
});

export const personSchema = z.object({
  order: z.number().int(),
  died: z.string().regex(ISO_DATE, 'died must be YYYY-MM-DD').optional(),
  image: z.string().optional(),
});

/**
 * How an opinion card links out. See scripts/extract-opinions.mjs for what each
 * kind means and why `broken` exists.
 */
export const OPINION_KINDS = ['external', 'pdf', 'local', 'internal', 'broken'] as const;

export const opinionSchema = z
  .object({
    title: z.string().min(1),
    kind: z.enum(OPINION_KINDS),
    // What `href` holds depends on `kind`, and only `external` is a URL:
    //   external — an absolute off-site URL
    //   pdf      — a filename under src/assets/publications/
    //   local    — a statement page's id, YYYYMMDD, under src/content/articles/
    //   internal — a site-relative path for getRelativeLocaleUrl()
    // Absent iff `broken`. Nothing here points at www.fratwn.org any more:
    // decision 18 shuts that origin down at launch.
    href: z.string().min(1).optional(),
    image: z.string().min(1).optional(),
    // A string, never a Date — see eventSchema.date. Optional because only 41%
    // of the Chinese cards carry a date at all, and none may be invented.
    date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD').optional(),
  })
  .refine((o) => (o.kind === 'broken') === (o.href === undefined), {
    message: 'every opinion needs an href except the one whose href is broken, which must have none',
    path: ['href'],
  });

/**
 * One file per locale, each holding a whole ordered list.
 *
 * The three lists are independent — zh-tw has 309 entries, en 57, ja 59, and
 * they point at different articles — so unlike events there is no per-locale
 * prose to fall back to, and no shared language-neutral half to split out.
 */
export const opinionListSchema = z.object({
  items: z.array(opinionSchema).min(1),
});

/**
 * One day of 十分鐘知天下.
 *
 * `href` is absolute and points at the legacy origin: the index is migrated but
 * the 2,088 day pages are not. The no-whitespace check is not decoration — the
 * legacy hrefs are authored as `"\n20260810\n.html"`, and a URL that kept those
 * newlines would still look plausible in the YAML.
 */
export const dailyNewsSchema = z.object({
  // A string, never a Date — see eventSchema.date. Present on every entry: the
  // date is the filename, so coverage here is 100%.
  date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD'),
  href: z
    .string()
    .regex(/^https:\/\/\S+$/, 'href must be an absolute https URL with no whitespace'),
});

/**
 * One file for the whole archive, in one language.
 *
 * The legacy site has no DailyNewsEN/JP.html, so unlike opinions there is not
 * even a per-locale list to split — the same 2,088 dates are shown to every
 * visitor, formatted for their locale at render time.
 */
export const dailyNewsArchiveSchema = z.object({
  items: z.array(dailyNewsSchema).min(1),
});

export const personProseSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  translation: z.enum(['human', 'ai']).default('human'),
});

export type EventData = z.infer<typeof eventSchema>;
export type ArticleData = z.infer<typeof articleSchema>;
export type ArticleProseData = z.infer<typeof articleProseSchema>;
export type ProseData = z.infer<typeof proseSchema>;
export type PersonData = z.infer<typeof personSchema>;
export type PersonProseData = z.infer<typeof personProseSchema>;
export type OpinionData = z.infer<typeof opinionSchema>;
export type DailyNewsData = z.infer<typeof dailyNewsSchema>;
