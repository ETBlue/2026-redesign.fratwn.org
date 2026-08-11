// src/lib/year-nav.ts
export interface YearEntry {
  key: string;
  label: string;
  count: number;
}

export interface YearNav {
  tabs: Array<YearEntry & { current: boolean }>;
  collapsed: Array<YearEntry & { current: boolean }>;
}

export function buildYearNav(
  years: ReadonlyArray<{ year: number; count: number }>,
  opts: { currentKey: string; recentLabel: string; maxSlots?: number },
): YearNav {
  const maxSlots = opts.maxSlots ?? 8;
  if (years.length === 0) return { tabs: [], collapsed: [] };

  const entries = years.map((y, i) => {
    const key = i === 0 ? 'recent' : String(y.year);
    return {
      key,
      label: i === 0 ? opts.recentLabel : String(y.year),
      count: y.count,
      current: key === opts.currentKey,
    };
  });

  // No collapsing needed: every entry gets its own slot.
  if (entries.length <= maxSlots) {
    return { tabs: entries, collapsed: [] };
  }

  // 更早 occupies one slot, so only maxSlots - 1 entries stay visible.
  return {
    tabs: entries.slice(0, maxSlots - 1),
    collapsed: entries.slice(maxSlots - 1),
  };
}
