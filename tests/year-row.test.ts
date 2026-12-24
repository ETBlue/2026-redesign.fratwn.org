import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { activeIndex } from '../src/lib/year-row';

describe('the active year of the row of years on 大事紀', () => {
  // The tops of the year sections, from the newest year down, measured from the window's top.
  it('at the top of the page the newest year is active', () => {
    expect(activeIndex([300, 900, 1500], 60, false)).toBe(0);
  });
  it('the year whose section has reached the row of years is active', () => {
    expect(activeIndex([-700, 58, 660], 60, false)).toBe(1);
    expect(activeIndex([-700, 61, 660], 60, false)).toBe(0);
    expect(activeIndex([-1300, -700, -40], 60, false)).toBe(2);
  });
  it('at the bottom of the page the oldest year is active, even if its section is short', () => {
    expect(activeIndex([-700, -100, 400], 60, true)).toBe(2);
  });
  it('no section gives no active year', () => {
    expect(activeIndex([], 60, false)).toBe(-1);
  });

  it('the page marks no year without the script; the mark is a weight and a segment on the one line of the row, not a seat', () => {
    // The row and its script are one component, used by 大事紀 and 保守觀點.
    const page = readFileSync(new URL('../src/components/YearRow.astro', import.meta.url), 'utf8');
    for (const user of ['AboutTimeline', 'OpinionArchive', 'DailyNewsArchive']) {
      expect(readFileSync(new URL(`../src/components/${user}.astro`, import.meta.url), 'utf8')).toContain('<YearRow');
    }
    // The markup marks a year only where each year is a page of its own (十分鐘知天下): `current`.
    expect(page.slice(page.indexOf('<nav'), page.indexOf('<script'))).toContain("aria-current={y.current ? 'page' : undefined}");
    expect(readFileSync(new URL('../src/components/AboutTimeline.astro', import.meta.url), 'utf8')).not.toContain('current:');
    expect(page).toContain("from '../lib/year-row'");
    const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
    const rule = css.match(/\.tl-years a\[aria-current\] \{([^}]*)\}/)![1];
    // Not colour alone: a heavier weight, and a 2 px segment in the accent colour on the row's hairline.
    expect(rule).toContain('font-weight: 600');
    expect(rule).not.toContain('text-decoration');
    const segment = css.match(/\.tl-years a\[aria-current\]::after \{([^}]*)\}/)![1];
    expect(segment).toContain('bottom: 0');
    expect(segment).toContain('height: 2px');
    expect(segment).toContain('background: var(--accent)');
    // One line: the row has a hairline in the divider colour and no border of its own.
    const row = css.match(/\n\.tl-years \{([^}]*)\}/)![1];
    expect(row).not.toContain('border-bottom');
    expect(css).toMatch(/\.tl-years::after \{[^}]*bottom: 0; height: 1px; background: var\(--rule\)/);
    // Stuck, the row has the fade under it.
    expect(css).toMatch(/\.tl-years\[data-stuck\]::before \{[^}]*var\(--float-edge\)/);
    expect(css).not.toMatch(/\.tl-years a\[aria-current\]::before/);
    // The count after a year keeps its own weight, and a screen reader hears a phrase, not the bare number.
    expect(css).toMatch(/\.tl-years-n \{[^}]*font-weight: 400;[^}]*color: var\(--ink-2\)/);
    expect(page).toContain('<span class="tl-years-n" aria-hidden="true">{y.count}</span><span class="sr-only">, {y.countText ?? y.count}</span>');
    // Narrow: one line that scrolls sideways, with a soft edge where more years are outside the screen.
    const narrow = css.slice(css.indexOf('/* Narrow: the row keeps one line and scrolls sideways'));
    expect(narrow.slice(0, narrow.indexOf('\n}\n'))).toMatch(/\.tl-years-list \{[^}]*no-repeat local,[^}]*no-repeat scroll/);
    expect(css).toMatch(/\.tl-years-list \{[^}]*overflow-x: auto/);
    expect(css).toMatch(/\.tl-years a \{[^}]*flex: none;[^}]*white-space: nowrap/);
    // The year of the page is brought into view before the first paint, by the row's own inline script.
    expect(page).toContain('list.scrollLeft = cur.offsetLeft');
  });
});
