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

// A single entry, `archive`, holding all 2,088 十分鐘知天下 day pages. The legacy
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
};
