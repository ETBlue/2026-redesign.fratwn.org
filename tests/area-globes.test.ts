import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { AREA_GLOBE, GLOBE_TINTS, GLOBES_PREVIEW_SCRIPT } from '../src/lib/area-globes';
import { DAILY_NEWS_AREAS } from '../src/content/schema';
import { monthsOf, leadItems, shortIntro } from '../src/lib/daily-news';

describe('the area globes', () => {
  it('each of the four areas has a globe file in both tints', () => {
    expect(Object.keys(AREA_GLOBE).sort()).toEqual([...DAILY_NEWS_AREAS].sort());
    expect(GLOBE_TINTS).toEqual(['green', 'teal']);
    for (const name of Object.values(AREA_GLOBE)) {
      for (const suffix of ['', '-teal']) {
        expect(existsSync(new URL(`../src/images/areas/${name}${suffix}.png`, import.meta.url)), name + suffix).toBe(true);
      }
    }
  });
});

/** Runs the inline script against a fake page and returns what it did. */
function run(search: string, stored: Record<string, string> = {}) {
  const attrs: Record<string, string> = {};
  const store = { ...stored };
  const win = {
    location: { search },
    sessionStorage: {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => { store[k] = v; },
    },
  };
  const doc = { documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; } } };
  new Function('window', 'document', 'location', 'URLSearchParams', GLOBES_PREVIEW_SCRIPT)(win, doc, win.location, URLSearchParams);
  return { attrs, store };
}

describe('the globe tint switch (temporary)', () => {
  it('does nothing with no value: the original green shows', () => {
    expect(run('').attrs).toEqual({});
  });
  it('applies ?globes=teal and remembers it for the tab', () => {
    const first = run('?globes=teal');
    expect(first.attrs).toEqual({ 'data-globes': 'teal' });
    expect(run('', first.store).attrs).toEqual({ 'data-globes': 'teal' });
  });
  it('?globes=green switches back, and an unknown value is ignored', () => {
    const first = run('?globes=teal');
    expect(run('?globes=green', first.store).attrs).toEqual({ 'data-globes': 'green' });
    expect(run('?globes=red').attrs).toEqual({});
  });
});

describe('the 十分鐘知天下 index', () => {
  it('groups the dates of a year by month, newest month first, days in order', () => {
    expect(monthsOf(['2026-08-10', '2026-08-02', '2026-07-31', '2026-08-05'])).toEqual([
      { month: '2026-08', days: ['2026-08-02', '2026-08-05', '2026-08-10'] },
      { month: '2026-07', days: ['2026-07-31'] },
    ]);
    expect(monthsOf([])).toEqual([]);
  });

  it('the lead shows the marked items of an area first, then the others, and keeps their order', () => {
    const items = [{ n: 1 }, { n: 2, focus: true }, { n: 3 }, { n: 4, focus: true }, { n: 5 }];
    expect(leadItems(items, 3).map((i) => i.n)).toEqual([1, 2, 4]);
    expect(leadItems(items, 2).map((i) => i.n)).toEqual([2, 4]);
    expect(leadItems(items, 9).map((i) => i.n)).toEqual([1, 2, 3, 4, 5]);
  });

  it('the band line is the page sentence without the name and the full stop', () => {
    expect(shortIntro('十分鐘知天下，每天十分鐘，洞悉國際脈動。', '十分鐘知天下')).toBe('每天十分鐘，洞悉國際脈動');
    expect(shortIntro('每天十分鐘。', '十分鐘知天下')).toBe('每天十分鐘');
    expect(shortIntro(undefined, '十分鐘知天下')).toBeUndefined();
  });
});
