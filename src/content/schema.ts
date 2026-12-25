import { z } from 'zod';

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The title half of a dated page's URL, without the date prefix (decision 22).
 *
 * Lower case, `a-z`, `0-9` and single hyphens, at most 40 characters — the
 * rule slugify() in src/lib/slug-rule.mjs applies, stated again here so a
 * hand-edited content file cannot smuggle in a URL the rule would never write.
 *
 * Empty is allowed and means "no title half yet": the page is served at its
 * date alone. Four pages are in that state on purpose, waiting on questions Q2
 * and Q3 in docs/open-questions.md.
 */
const slugField = z
  .string()
  .regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lower-case a-z, 0-9 and single hyphens')
  .max(40, 'slug must be at most 40 characters')
  .default('');

export const eventSchema = z
  .object({
    date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD'),
    dateEnd: z.string().regex(ISO_DATE, 'dateEnd must be YYYY-MM-DD').optional(),
    slug: slugField,
    section: z.enum(['domestic', 'international']),
    gallery: z.array(z.string()).min(1, 'an event needs at least one image'),
    hero: z.string().optional(),
    links: z
      .array(z.object({ url: z.string().url(), source: z.string().min(1) }))
      .default([]),
    /**
     * The column of the home page's 國際夥伴交流 section this event belongs to, if
     * any: `tw` (in Taiwan, with guests from several partner countries), `us`
     * or `jp`. One value only, so no event is shown twice. See
     * src/lib/alliance.ts.
     */
    alliance: z.enum(['tw', 'us', 'jp']).optional(),
    /**
     * For an event of 國際交流: the countries of the partners or guests, or
     * where the event was, as ISO 3166 alpha-2 codes in lower case
     * (`[jp, us]`). The section's pages by country are made from it
     * (src/lib/countries.ts). `tw` is only for an event with no foreign side.
     */
    countries: z.array(z.string().regex(/^[a-z]{2}$/, 'a country is two lower-case letters')).optional(),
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
 * Who made a picture this site did not make, printed under it.
 *
 * Three parts, because that is what a usable credit needs: what the picture is,
 * who holds it, and what allows this site to show it. `href` is the page that
 * carries the licence statement, so the claim can be checked rather than
 * trusted.
 *
 * It lives in the content file, not in the component: the component must not
 * know that one particular picture came from a museum.
 */
export const imageCreditSchema = z.object({
  title: z.string().min(1),
  source: z.string().min(1),
  licence: z.string().min(1),
  href: z.string().url().optional(),
});

/**
 * One illustration inside an article's prose.
 *
 * Exactly one of `file` and `src`:
 *   file — a picture in src/images/, which this site serves itself
 *   src  — an absolute https URL, which the visitor's browser fetches from
 *          another organisation. Only the FAO photo uses it; see the Open item
 *          in docs/decisions.md.
 *
 * `alt` is empty on almost all of them on purpose. The legacy markup gave most
 * of these no alt text, and several of the rest carry a copy-and-paste mistake
 * (three unrelated photos are all labelled "CODEX"). An invented description
 * would be a guess printed as a fact.
 */
export const articleImageSchema = z
  .object({
    file: z.string().min(1).optional(),
    src: z.string().regex(/^https:\/\/\S+$/, 'src must be an absolute https URL').optional(),
    alt: z.string().default(''),
    credit: imageCreditSchema.optional(),
  })
  .refine((i) => (i.file === undefined) !== (i.src === undefined), {
    message: 'an image needs either a `file` in src/images/ or an absolute `src`, not both',
    path: ['file'],
  });

/**
 * A banner that advertises something other than the page it sits on.
 *
 * `20190317_0.jpg` at the foot of Z20201110.html is the case that forced this:
 * it is not an illustration of that statement at all, it advertises 福和會's own
 * booklet. So it is not an image in the prose — it is its own section above the
 * footer, and **the text drawn inside the picture is stored here as text**, so a
 * reader, a search engine and a translator can all get at it. The picture is
 * then decorative and carries an empty alt.
 *
 * `href` is either a filename in src/assets/publications/ or an absolute URL.
 *
 * Shared on purpose: an event can carry the same block without a second schema.
 */
export const ctaSchema = z.object({
  image: z.string().min(1),
  href: z.string().min(1),
  headline: z.string().min(1),
  subhead: z.string().optional(),
  // The rows printed on the banner, in the order they are printed.
  items: z
    .array(z.object({ title: z.string().min(1), people: z.string().min(1) }))
    .default([]),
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
  // The same field an event carries, and the same rule. See slugField above.
  slug: slugField,
  images: z.array(articleImageSchema).default([]),
  cta: ctaSchema.optional(),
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
    // Absent iff `broken`. Nothing here points at the old origin any more:
    // decision 18 shuts that origin down at launch. The host is not spelled out
    // in this comment on purpose — the coverage scan reads every file under
    // `src/` and counts the bare host name, so writing it here would report a
    // link that is not one.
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
 * The date is the whole record. There used to be an `href` pointing at the day
 * page on the old origin; decision 19 migrated the day pages into this site, so
 * the index builds its link from the date and no URL is stored. The old URL is
 * still needed for the redirect stubs, and lives in
 * `src/lib/daily-news-index.json` as a path with no origin.
 */
export const dailyNewsSchema = z.object({
  // A string, never a Date — see eventSchema.date. Present on every entry: the
  // date is the filename, so coverage here is 100%.
  date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD'),
});

/**
 * One file for the whole archive, in one language.
 *
 * The legacy site has no DailyNewsEN/JP.html, so unlike opinions there is not
 * even a per-locale list to split — the same 2,225 dates are shown to every
 * visitor, formatted for their locale at render time.
 */
export const dailyNewsArchiveSchema = z.object({
  items: z.array(dailyNewsSchema).min(1),
});

/**
 * The four world regions a day page divides the news into, in the order the old
 * page prints them. This is `area` below, and it is what the day page groups on.
 */
export const DAILY_NEWS_AREAS = ['印太', '歐俄', '美洲', '亞非'] as const;

/**
 * One news item on one day of 十分鐘知天下.
 *
 * `area` is the world region — 印太, 歐俄, 美洲, 亞非 — taken from the banner
 * image that opens each block. The day page groups on it. Optional: a 焦點
 * highlight that matched no regional item has one only when its own marker gave
 * it one, and the 2020 marker cannot be read (see markerArea in
 * scripts/extract-daily-news-days.mjs).
 *
 * `region` is the country label the old page printed in bold — 美國, 葉門. The
 * day page prints it on each row, inside its area group. It is optional because
 * two things arrive without one: the first items under a banner, before any
 * country is named, and a 焦點 highlight that matched no regional item.
 *
 * `href` is the source article, from the 🌐 link after the item. Optional: no
 * 2020 page has one, and 2021 only gains them part-way through the year.
 *
 * `focus` marks what the old page also printed in its 焦點 block. A flag, not a
 * second copy — that is the whole of decision 20. Absent means false.
 */
export const dailyNewsItemSchema = z.object({
  // An enum, not a free string: four names, and a fifth would be an extraction
  // fault rather than new content.
  area: z.enum(DAILY_NEWS_AREAS).optional(),
  region: z.string().min(1).optional(),
  text: z.string().min(1),
  href: z
    .string()
    .regex(/^https?:\/\/\S+$/, 'href must be an absolute URL with no whitespace')
    .optional(),
  focus: z.boolean().optional(),
});

/**
 * One day page: `src/content/daily-news/days/{YYYY}/{YYYYMMDD}.yaml`.
 *
 * `items` may not be empty. A day that parsed to nothing is a broken extraction,
 * and an empty file would hide it behind a page that renders but says nothing —
 * so the extractor reports that date instead of writing the file, and this
 * rejects one that arrives by any other route.
 */
export const dailyNewsDaySchema = z.object({
  // A string, never a Date. See eventSchema.date.
  date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD'),
  items: z.array(dailyNewsItemSchema).min(1, 'a day needs at least one item'),
});

export const personProseSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  /** A title that stands before the name, such as "Dr." or "Prof.". */
  prefix: z.string().min(1).optional(),
  translation: z.enum(['human', 'ai']).default('human'),
});

export type EventData = z.infer<typeof eventSchema>;
export type ArticleData = z.infer<typeof articleSchema>;
export type ArticleImageData = z.infer<typeof articleImageSchema>;
export type ImageCreditData = z.infer<typeof imageCreditSchema>;
export type CtaData = z.infer<typeof ctaSchema>;
export type ArticleProseData = z.infer<typeof articleProseSchema>;
export type ProseData = z.infer<typeof proseSchema>;
export type PersonData = z.infer<typeof personSchema>;
export type PersonProseData = z.infer<typeof personProseSchema>;
export type OpinionData = z.infer<typeof opinionSchema>;
export type DailyNewsData = z.infer<typeof dailyNewsSchema>;
export type DailyNewsItemData = z.infer<typeof dailyNewsItemSchema>;
export type DailyNewsDayData = z.infer<typeof dailyNewsDaySchema>;
