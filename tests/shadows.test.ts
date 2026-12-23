import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * One rule for shadows: a shadow means "this is above other content".
 * Nothing else has one. See docs/design/guide.md, section 5.
 *
 * Every `box-shadow` and `drop-shadow` in src/ must be in this list, with
 * exactly this value. A new shadow fails the test until it is sorted here.
 */
const FLOAT = 'var(--shadow-float)';
const ALLOWED: Record<string, { why: 'float' | 'picture' | 'line'; value: string }> = {
  // Things that float over the page.
  '.site-menu > nav': { why: 'float', value: FLOAT },
  '.year-more-panel, .year-select-panel': { why: 'float', value: FLOAT },
  // Parts of the round-table picture.
  '.ht-num': { why: 'picture', value: '3px 2px 4px -2px rgba(var(--shade-rgb), .5)' },
  '.rt-ring': { why: 'picture', value: 'drop-shadow(15px 10px 18px rgba(var(--shade-rgb), .24))' },
  // Lines and rings with no blur: they are drawn with box-shadow, but they are not shadows.
  '.rt-name[data-seat] .rt-person': { why: 'line', value: '0 calc(var(--seat-on, 0) * 2px) 0 var(--table)' },
  '.home-guests': { why: 'line', value: '0 1px 0 rgba(255, 255, 255, .5), 0 -1px 0 rgba(var(--shade-rgb), .15)' },
  '.person:target': { why: 'line', value: '0 0 0 12px var(--sheet), 0 0 0 14px var(--table)' },
  '.site-footer': { why: 'line', value: '0 -1px 0 rgba(var(--inlay-rgb), .5)' },
};

const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : [p];
});
const SRC = files('src').filter((f) => /\.(css|astro|ts|mjs|js|svg)$/.test(f));

describe('shadows', () => {
  const css = readFileSync('src/styles/base.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim().replace(/\s+/g, ' '), body: m[2] }));
  const found = rules.flatMap((r) => [...r.body.matchAll(/(?:box-shadow|filter|text-shadow):\s*([^;]+);/g)]
    .filter((m) => m[0].startsWith('box-shadow') || m[0].startsWith('text-shadow') || m[1].includes('drop-shadow'))
    .map((m) => ({ sel: r.sel, value: m[1].trim() })));

  it('every shadow in base.css is in the allowed list, with its exact value', () => {
    for (const f of found) {
      expect(ALLOWED[f.sel], `a shadow on "${f.sel}" is not in the allowed list`).toBeDefined();
      expect(f.value, f.sel).toBe(ALLOWED[f.sel].value);
    }
    expect(found.map((f) => f.sel).sort()).toEqual(Object.keys(ALLOWED).sort());
  });

  it('no other file in src/ has a shadow', () => {
    for (const f of SRC.filter((p) => !p.endsWith('base.css') && !p.endsWith('tokens.css'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/box-shadow|drop-shadow\(|text-shadow|feDropShadow/);
    }
  });

  it('the float shadow is one token, and it is the only shadow token', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    expect([...new Set([...tokens.matchAll(/--shadow-[a-z-]+(?=:)/g)].map((m) => m[0]))]).toEqual(['--shadow-float']);
    expect(tokens.match(/--shadow-float:/g)).toHaveLength(1);
  });

  it('a line made with box-shadow has no blur', () => {
    for (const [sel, a] of Object.entries(ALLOWED).filter(([, x]) => x.why === 'line')) {
      // Each part: x, y, blur 0, then an optional spread and the colour.
      for (const part of a.value.split(/,(?![^(]*\))/)) expect(part.trim(), sel).toMatch(/^(0|-?\d+px|calc\([^)]*\)[^ ]*\)?) (0|-?\d+px|calc\(.*?\)\)?) 0 /);
    }
  });

  it('photographs have a 1 px line inside the picture, not a shadow', () => {
    const rule = rules.find((r) => r.body.includes('outline: 1px solid var(--photo-edge)'))!;
    for (const sel of ['.hero-image img', '.card-thumb img', '.ally-photo img', '.event-cover img', '.about-photo img', '.tl-pic img', '.opinion-thumb', '.values-banner']) {
      expect(rule.sel.split(',').map((x) => x.trim()), sel).toContain(sel);
    }
    expect(rule.body).toContain('outline-offset: -1px');
  });

  it('buttons are flat: no gradient, no lift', () => {
    for (const sel of ['.button', '.home-links a:first-child']) {
      const r = rules.find((x) => x.sel === sel)!;
      expect(r.body, sel).toContain('background: var(--table);');
      expect(r.body, sel).not.toMatch(/gradient|transform/);
    }
    expect(css).not.toMatch(/\.pub-link:hover \.pub-cover \{[^}]*transform/);
  });
});
