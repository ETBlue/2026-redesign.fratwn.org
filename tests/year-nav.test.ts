// tests/year-nav.test.ts
import { describe, it, expect } from 'vitest';
import { buildYearNav } from '../src/lib/year-nav';

// The real 國內活動 shape from the audit: newest year plus eight archives.
const domestic = [
  { year: 2026, count: 5 }, { year: 2025, count: 14 }, { year: 2024, count: 11 },
  { year: 2023, count: 12 }, { year: 2022, count: 10 }, { year: 2021, count: 6 },
  { year: 2020, count: 12 }, { year: 2019, count: 8 }, { year: 2018, count: 2 },
];

const opts = { currentKey: 'recent', recentLabel: '最新' };

describe('buildYearNav', () => {
  it('labels the newest year 最新 and keys it "recent"', () => {
    const nav = buildYearNav(domestic, opts);
    expect(nav.tabs[0]).toMatchObject({ key: 'recent', label: '最新', count: 5, current: true });
  });

  it('shows 最新 plus six years when collapsing is needed', () => {
    const nav = buildYearNav(domestic, opts);
    expect(nav.tabs.map((t) => t.label)).toEqual(
      ['最新', '2025', '2024', '2023', '2022', '2021', '2020'],
    );
  });

  it('collapses the remainder, oldest last', () => {
    const nav = buildYearNav(domestic, opts);
    expect(nav.collapsed.map((c) => c.label)).toEqual(['2019', '2018']);
  });

  it('leaves seven tabs so the 更早 control is the eighth slot', () => {
    expect(buildYearNav(domestic, opts).tabs).toHaveLength(7);
  });

  it('shows everything and collapses nothing at exactly eight entries', () => {
    const nav = buildYearNav(domestic.slice(0, 8), opts);
    expect(nav.tabs).toHaveLength(8);
    expect(nav.collapsed).toEqual([]);
  });

  it('shows everything below eight entries', () => {
    const nav = buildYearNav(domestic.slice(0, 3), opts);
    expect(nav.tabs.map((t) => t.label)).toEqual(['最新', '2025', '2024']);
    expect(nav.collapsed).toEqual([]);
  });

  it('marks the current year inside the collapsed set', () => {
    const nav = buildYearNav(domestic, { ...opts, currentKey: '2018' });
    expect(nav.tabs.some((t) => t.current)).toBe(false);
    expect(nav.collapsed.find((c) => c.key === '2018')!.current).toBe(true);
  });

  it('keys archive years by their number', () => {
    expect(buildYearNav(domestic, opts).tabs[1].key).toBe('2025');
  });

  it('handles a section with a single year', () => {
    const nav = buildYearNav([{ year: 2026, count: 3 }], opts);
    expect(nav.tabs).toEqual([{ key: 'recent', label: '最新', count: 3, current: true }]);
    expect(nav.collapsed).toEqual([]);
  });

  it('returns empty navigation for an empty section', () => {
    expect(buildYearNav([], opts)).toEqual({ tabs: [], collapsed: [] });
  });
});
