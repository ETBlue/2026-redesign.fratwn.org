import { describe, it, expect } from 'vitest';
import { groupOpinions, EARLIER_ID } from '../src/lib/opinion-groups';

const d = (date?: string, n = 0) => ({ date, n });

describe('groupOpinions', () => {
  it('makes one group per year, newest year first, and keeps the order inside', () => {
    const items = [d('2026-03-01', 1), d('2025-12-01', 2), d('2024-11-01', 3), d('2025-01-01', 4)];
    const groups = groupOpinions(items);
    expect(groups.map((g) => g.year)).toEqual(['2026', '2025', '2024']);
    expect(groups[1].items.map((o) => o.n)).toEqual([2, 4]);
    expect(groups.map((g) => g.id)).toEqual(['y2026', 'y2025', 'y2024']);
  });

  it('puts the first item with no date and all after it in one last group', () => {
    const items = [d('2026-03-01', 1), d(undefined, 2), d('2021-05-01', 3), d(undefined, 4)];
    const groups = groupOpinions(items);
    expect(groups.map((g) => g.id)).toEqual(['y2026', EARLIER_ID]);
    expect(groups[1].year).toBeUndefined();
    expect(groups[1].items.map((o) => o.n)).toEqual([2, 3, 4]);
  });

  it('loses no item and repeats none', () => {
    const items = [d('2026-03-01', 1), d('2025-03-01', 2), d(undefined, 3), d(undefined, 4)];
    expect(groupOpinions(items).flatMap((g) => g.items.map((o) => o.n)).sort()).toEqual([1, 2, 3, 4]);
  });

  it('has no last group when every item has a date, and no group for an empty list', () => {
    expect(groupOpinions([d('2026-03-01')]).map((g) => g.id)).toEqual(['y2026']);
    expect(groupOpinions([])).toEqual([]);
  });
});
