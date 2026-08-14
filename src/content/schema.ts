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
    // Absolute for external/pdf/local; a site-relative path for `internal`,
    // which the renderer feeds to getRelativeLocaleUrl(). Absent iff `broken`.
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

export const personProseSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  translation: z.enum(['human', 'ai']).default('human'),
});

export type EventData = z.infer<typeof eventSchema>;
export type ProseData = z.infer<typeof proseSchema>;
export type PersonData = z.infer<typeof personSchema>;
export type PersonProseData = z.infer<typeof personProseSchema>;
export type OpinionData = z.infer<typeof opinionSchema>;
