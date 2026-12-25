import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'zod';
import {
  eventSchema,
  proseSchema,
  articleSchema,
  articleProseSchema,
  personSchema,
  personProseSchema,
  opinionListSchema,
  dailyNewsArchiveSchema,
  dailyNewsDaySchema,
} from './content/schema';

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

// The 8 statement pages from 2020news/Z*.html (decision 21). Same two-file
// shape as an event: language-neutral facts in article.yaml, prose per locale.
// Only zh-tw.md exists today — all eight are Traditional Chinese only.
const articles = defineCollection({
  loader: glob({
    pattern: '**/article.yaml',
    base: './src/content/articles',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: articleSchema,
});

const articleProse = defineCollection({
  loader: glob({
    pattern: '**/{zh-tw,ja,en}.md',
    base: './src/content/articles',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: articleProseSchema,
});

const people = defineCollection({
  loader: glob({
    pattern: '**/person.yaml',
    base: './src/content/people',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: personSchema,
});

const peopleProse = defineCollection({
  loader: glob({
    pattern: '**/{zh-tw,ja,en}.md',
    base: './src/content/people',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: personProseSchema,
});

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

// One entry per locale, each the whole 保守觀點 list for that language. The
// three lists are independent rather than translations of each other, so the
// id is the locale and there is no fallback chain.
const opinions = defineCollection({
  loader: glob({
    pattern: '{zh-tw,ja,en}.yaml',
    base: './src/content/opinions',
    generateId: ({ entry }) => entry.replace(/\.yaml$/, ''),
  }),
  schema: opinionListSchema,
});

// A single entry, `archive`, holding all 2,225 十分鐘知天下 day pages. The legacy
// archive exists in Traditional Chinese only, so there is nothing to key by
// locale: the one list is rendered in all three, with the dates formatted per
// locale.
const dailyNews = defineCollection({
  loader: glob({
    pattern: 'archive.yaml',
    base: './src/content/daily-news',
    generateId: ({ entry }) => entry.replace(/\.yaml$/, ''),
  }),
  schema: dailyNewsArchiveSchema,
});

// The 2,224 day pages themselves, one entry per day. The id is the ISO date, so
// a route can build `/{locale}/daily-news/{YYYY-MM-DD}/` from it with nothing
// in between, and the entries sort by id.
//
// 2,224, not 2,225: the index lists 2025-10-29 but the old site never served a
// page for it. See docs/daily-news-fetch-report.md.
const dailyNewsDays = defineCollection({
  loader: glob({
    pattern: '*/*.yaml',
    base: './src/content/daily-news/days',
    generateId: ({ entry }) => {
      const stamp = entry.match(/(\d{4})(\d{2})(\d{2})\.yaml$/);
      if (!stamp) throw new Error(`${entry}: a day file must be named YYYYMMDD.yaml`);
      return `${stamp[1]}-${stamp[2]}-${stamp[3]}`;
    },
  }),
  schema: dailyNewsDaySchema,
});

export const collections = {
  events,
  eventProse,
  articles,
  articleProse,
  people,
  peopleProse,
  pages,
  opinions,
  dailyNews,
  dailyNewsDays,
};
