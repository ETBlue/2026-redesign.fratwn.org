import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'zod';
import {
  eventSchema,
  proseSchema,
  personSchema,
  personProseSchema,
  opinionListSchema,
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

export const collections = { events, eventProse, people, peopleProse, pages, opinions };
