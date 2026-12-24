import { describe, it, expect } from 'vitest';
import { groupByYear, recentEvents, eventYearRow, leadForm, COVER_SLOT, LIST_LEAD_SLOT, sortNewestFirst } from '../src/lib/events';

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

import { dateBlock } from '../src/lib/events';

describe('dateBlock', () => {
  it('prints one day as month.day and the year', () => {
    expect(dateBlock('2026-04-11')).toEqual({ day: '04.11', year: '2026' });
  });
  it('prints a range inside one month with the end day only', () => {
    expect(dateBlock('2025-04-26', '2025-04-27')).toEqual({ day: '04.26–27', year: '2025' });
  });
  it('prints a range across months with the end month', () => {
    expect(dateBlock('2019-08-31', '2019-09-01')).toEqual({ day: '08.31–09.01', year: '2019' });
  });
  it('prints a range across years with both years', () => {
    expect(dateBlock('2024-12-30', '2025-01-02')).toEqual({ day: '12.30–01.02', year: '2024–2025' });
  });
  it('treats an end equal to the start as one day', () => {
    expect(dateBlock('2026-01-17', '2026-01-17')).toEqual({ day: '01.17', year: '2026' });
  });
});

import { summaryText } from '../src/lib/events';

describe('summaryText', () => {
  it('adds an ellipsis to a summary cut mid-sentence', () => {
    expect(summaryText('福和會於4月26、27兩日，於竹山')).toBe('福和會於4月26、27兩日，於竹山…');
  });
  it('leaves a summary that ends a sentence alone', () => {
    expect(summaryText('共同見證台灣民間力量。')).toBe('共同見證台灣民間力量。');
    expect(summaryText('It ended.')).toBe('It ended.');
    expect(summaryText('「民主之盾」')).toBe('「民主之盾」');
  });
  it('trims, and leaves an empty summary empty', () => {
    expect(summaryText('  abc  ')).toBe('abc…');
    expect(summaryText('')).toBe('');
  });
});

describe('the date and the meta line of an event entry are shared', () => {
  it('photosLabel gives the photo count in each locale', async () => {
    const { photosLabel } = await import('../src/lib/events');
    expect(photosLabel('zh-tw', 15)).toBe('15 張照片');
    expect(photosLabel('ja', 15)).toBe('写真 15 枚');
    expect(photosLabel('en', 1)).toBe('1 photo');
    expect(photosLabel('en', 15)).toBe('15 photos');
  });

  it('the lead event and the rows use the same parts, and neither has its own format', async () => {
    const { readFileSync } = await import('node:fs');
    for (const name of ['Hero', 'EventCard']) {
      const src = readFileSync(new URL(`../src/components/${name}.astro`, import.meta.url), 'utf8');
      expect(src).toContain("import EventDate from './EventDate.astro'");
      expect(src).toContain("import EventMeta from './EventMeta.astro'");
      expect(src).toContain("import EventNotes from './EventNotes.astro'");
      expect(src).not.toContain('張照片');
      expect(src).not.toContain('formatEventDateRange');
      expect(src).not.toContain('dateBlock');
    }
  });
});

describe('recentEvents: what the first page of a section shows', () => {
  const ev = (date: string) => ({ slug: date, data: { date } }) as never;
  const groups = (dates: string[]) => groupByYear(dates.map(ev));
  const dates = (list: { slug: string }[]) => list.map((e) => e.slug);

  it('shows the whole newest year when it has enough events', () => {
    const g = groups(['2026-01-01', '2026-02-01', '2026-03-01', '2025-05-01']);
    expect(dates(recentEvents(g, 3))).toEqual(['2026-03-01', '2026-02-01', '2026-01-01']);
  });
  it('goes on into earlier years, newest first, until it has the least number', () => {
    const g = groups(['2026-04-11', '2025-10-01', '2025-03-01', '2024-06-01', '2023-02-01', '2022-01-01']);
    expect(dates(recentEvents(g, 5))).toEqual(['2026-04-11', '2025-10-01', '2025-03-01', '2024-06-01', '2023-02-01']);
  });
  it('shows all there is when the section has fewer', () => {
    expect(dates(recentEvents(groups(['2026-04-11', '2024-06-01']), 5))).toEqual(['2026-04-11', '2024-06-01']);
    expect(recentEvents([], 5)).toEqual([]);
  });
});

describe('leadForm: how a lead photograph is shown, by the size of its file', () => {
  it('fills its place when the file is as wide as the place and is a landscape picture', () => {
    expect(leadForm({ width: 1600, height: 1067 }, COVER_SLOT)).toBe('cover');
    expect(leadForm({ width: COVER_SLOT, height: 700 }, COVER_SLOT)).toBe('cover');
    expect(leadForm({ width: 960, height: 640 }, LIST_LEAD_SLOT)).toBe('cover');
  });
  it('is shown whole, never larger than its file, when the file is narrower than the place', () => {
    expect(leadForm({ width: 466, height: 960 }, COVER_SLOT)).toBe('framed');
    expect(leadForm({ width: 1024, height: 700 }, COVER_SLOT)).toBe('framed');
    expect(leadForm({ width: 466, height: 960 }, LIST_LEAD_SLOT)).toBe('framed');
  });
  it('is shown whole when it is a portrait or nearly square picture, however large', () => {
    expect(leadForm({ width: 1200, height: 1600 }, COVER_SLOT)).toBe('framed');
    expect(leadForm({ width: 1400, height: 1300 }, COVER_SLOT)).toBe('framed');
  });
});

describe('eventYearRow: the row of years of an event section', () => {
  const groups = [{ year: 2026 }, { year: 2025 }, { year: 2023 }];

  it('starts with 「最新」 for the first page, then one link per earlier year', () => {
    expect(eventYearRow(groups, 'zh-tw', 'domestic', 'recent')).toEqual([
      { path: 'domestic/', label: '最新', current: true },
      { path: 'domestic/2025/', label: '2025', current: false },
      { path: 'domestic/2023/', label: '2023', current: false },
    ]);
  });

  it('marks the year of a year page, and only that one', () => {
    const row = eventYearRow(groups, 'en', 'international', '2023');
    expect(row.map((r) => r.label)).toEqual(['Recent', '2025', '2023']);
    expect(row.filter((r) => r.current).map((r) => r.path)).toEqual(['international/2023/']);
  });

  it('is empty for a section with no events', () => {
    expect(eventYearRow([], 'ja', 'domestic', 'recent')).toEqual([]);
  });
});
