// src/lib/about-rows.ts
//
// The rows of the 關於本會 timeline, read from the content at build time, for
// the two pages that use them: the 大事紀 page (the whole list) and the
// section's first page (the founding entry and its photograph).
//
// The timeline is src/content/pages/about/<locale>.md, read as data
// (./about-timeline.ts): each entry linked to its event page where one
// exists, with that event's photograph.
//
// This file reads astro:content, so it runs in the Astro build only. The
// rules it applies are in ./about-timeline.ts, which the tests load.
import { getCollection, getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import type { Locale } from './locale';
import { TAB_PATH } from './about-tabs';
import { eventPath } from './slugs';
import { loadImage } from './images';
import {
  parseTimeline, mergeTimeline, timelineYears, eventIdFor, dayOfYear,
  SAME_ENTRY, ORGANISATION_ENTRIES, pickPicture, type TimelineEntry,
} from './about-timeline';

export type TimelineRow = TimelineEntry & {
  day: string; org?: 'founding' | 'chair'; href?: string; section?: string;
  picture?: ImageMetadata; whole: boolean; cover: boolean;
};

export async function loadTimelineRows(locale: Locale, url: (path: string) => string) {
  const fullFile = await getEntry('pages', 'about/zh-tw');
  const ownFile = locale === 'zh-tw' ? fullFile : await getEntry('pages', `about/${locale}`);
  const full = parseTimeline(fullFile!.body ?? '');
  const entries = locale === 'zh-tw' || !ownFile
    ? full.map((e) => ({ ...e, lang: locale === 'zh-tw' ? undefined : ('zh-Hant' as const) }))
    : mergeTimeline(full, parseTimeline(ownFile.body ?? ''), SAME_ENTRY[locale]);
  const fullKeys = new Set(full.map((e) => e.key));

  const events = await getCollection('events');
  const eventById = new Map(events.map((e) => [e.id, e]));
  const eventIds = new Set(eventById.keys());

  // The founding entry's photograph also stands in the introduction, on the section's first page.
  const foundingKey = Object.keys(ORGANISATION_ENTRIES).find((k) => ORGANISATION_ENTRIES[k] === 'founding')!;
  const foundingEvent = eventById.get(eventIdFor(foundingKey, eventIds)!)!;
  const foundingFile = foundingEvent.data.hero ?? foundingEvent.data.gallery[0];
  const foundingPicture = await loadImage(foundingFile);

  // Each entry's picture: a photograph of its event that the page does not
  // show yet (pickPicture). Newest entry first, one after the other, so no
  // picture is used twice.
  const used = new Set<string>();
  const sorted = timelineYears(entries).flatMap((y) => y.entries);
  const rows: TimelineRow[] = [];
  for (const entry of sorted) {
    const eventId = fullKeys.has(entry.key) ? eventIdFor(entry.key, eventIds) : undefined;
    const event = eventId ? eventById.get(eventId) : undefined;
    const org = ORGANISATION_ENTRIES[entry.key];
    let picture: ImageMetadata | undefined;
    let whole = false;
    let cover = false;
    if (event) {
      const files = [...new Set([event.data.hero, ...event.data.gallery].filter((f): f is string => Boolean(f)))];
      const loaded = await Promise.all(files.map(async (file) => ({ file, image: await loadImage(file) })));
      const choice = pickPicture(loaded.map((l) => ({ file: l.file, width: l.image.width, height: l.image.height })), used);
      if (choice) {
        used.add(choice.file);
        picture = loaded.find((l) => l.file === choice.file)!.image;
        whole = choice.whole;
        cover = choice.cover;
      }
    }
    rows.push({
      ...entry,
      day: dayOfYear(entry.date),
      org,
      href: event ? url(eventPath({ id: event.id, ...event.data })) : org === 'chair' ? url(TAB_PATH.roster) : undefined,
      section: event?.data.section,
      picture,
      whole,
      cover,
    });
  }
  return { rows, events, foundingPicture };
}
