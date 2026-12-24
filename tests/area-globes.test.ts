import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { AREA_GLOBE } from '../src/lib/area-globes';
import { DAILY_NEWS_AREAS } from '../src/content/schema';
import { monthsOf, leadItems, shortIntro } from '../src/lib/daily-news';

describe('the area globes', () => {
  it('each of the four areas has one globe file', () => {
    expect(Object.keys(AREA_GLOBE).sort()).toEqual([...DAILY_NEWS_AREAS].sort());
    for (const name of Object.values(AREA_GLOBE)) {
      expect(existsSync(new URL(`../src/images/areas/${name}.png`, import.meta.url)), name).toBe(true);
      expect(existsSync(new URL(`../src/images/areas/${name}-teal.png`, import.meta.url)), `${name}: a second tint`).toBe(false);
    }
  });
  it('there is one tint and no switch; the globe has no shadow', () => {
    const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    expect(read('../src/layouts/BaseLayout.astro')).not.toMatch(/globes/i);
    expect(read('../src/components/AreaGlobe.astro').match(/<Image /g)).toHaveLength(1);
    const css = read('../src/styles/base.css');
    expect(css).not.toContain('data-globes');
    for (const rule of css.match(/\.area-globe[^{]*\{[^}]*\}/g)!) expect(rule).not.toMatch(/shadow/);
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
