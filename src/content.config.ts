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
