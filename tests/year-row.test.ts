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

  it('the page marks no year without the script; the mark is a weight and an underline, not a seat', () => {
    const page = readFileSync(new URL('../src/components/AboutTimeline.astro', import.meta.url), 'utf8');
    expect(page.slice(0, page.indexOf('<script'))).not.toContain('aria-current');
    expect(page).toContain("from '../lib/year-row'");
    const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
    const rule = css.match(/\.tl-years a\[aria-current\] \{([^}]*)\}/)![1];
    // Not colour alone: a heavier weight and an underline in the accent colour.
    expect(rule).toContain('font-weight: 600');
    expect(rule).toContain('text-decoration: underline');
    expect(rule).toContain('text-decoration-color: var(--accent)');
    expect(css).not.toMatch(/\.tl-years a\[aria-current\]::before/);
  });
});
