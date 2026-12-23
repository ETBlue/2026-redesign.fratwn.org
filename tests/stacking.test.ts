// One stacking order for the site. Every `z-index` in the style sheet reads
// one of the tokens below, and the header (which holds the open main menu)
// is above every other part of a page.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../src/styles/base.css');
const tokens = read('../src/styles/tokens.css');
const z = Object.fromEntries(
  [...tokens.matchAll(/--(z-[a-z]+):\s*(\d+);/g)].map((m) => [m[1], Number(m[2])]),
);

describe('the stacking order', () => {
  it('has five levels, in this order', () => {
    expect(Object.keys(z).sort()).toEqual(['z-above', 'z-header', 'z-panel', 'z-skip', 'z-sticky']);
    expect(z['z-above']).toBeLessThan(z['z-sticky']);
    expect(z['z-sticky']).toBeLessThan(z['z-panel']);
    expect(z['z-panel']).toBeLessThan(z['z-header']);
    expect(z['z-header']).toBeLessThan(z['z-skip']);
  });

  it('every z-index in the style sheet reads a token', () => {
    const values = [...css.matchAll(/z-index:\s*([^;}]+)/g)].map((m) => m[1].trim());
    expect(values.length).toBeGreaterThan(5);
    for (const v of values) expect(v).toMatch(/^var\(--z-(above|sticky|panel|header|skip)\)$/);
  });

  it('the header, with the open main menu, is above the row of years and the panels', () => {
    const rule = (selector: string) => css.match(new RegExp(`^${selector} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';
    expect(rule('\\.site-header')).toContain('z-index: var(--z-header)');
    expect(rule('\\.tl-years')).toContain('z-index: var(--z-sticky)');
    expect(rule('\\.year-more-panel, \\.year-select-panel')).toContain('z-index: var(--z-panel)');
  });
});
