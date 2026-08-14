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

export const personProseSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  translation: z.enum(['human', 'ai']).default('human'),
});

export type EventData = z.infer<typeof eventSchema>;
export type ProseData = z.infer<typeof proseSchema>;
export type PersonData = z.infer<typeof personSchema>;
export type PersonProseData = z.infer<typeof personProseSchema>;
