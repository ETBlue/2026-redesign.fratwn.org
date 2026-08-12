import { describe, it, expect } from 'vitest';
import { groupByYear, sortNewestFirst } from '../src/lib/events';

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
