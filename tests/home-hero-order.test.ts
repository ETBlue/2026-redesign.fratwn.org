// The reading order of the home hero: the slogan, the values, the name, the
// mission line. It reads dist/, so run `npm run build` first.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { SLOGANS } from '../src/lib/slogan';
import { NAME_MARK_EN } from '../src/lib/brand';
import { LOCALES } from '../src/lib/locale';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const css = readFileSync(fileURLToPath(new URL('../src/styles/base.css', import.meta.url)), 'utf8');

describe.skipIf(!existsSync(dist))('the home hero reads slogan, values, name, mission', () => {
  for (const locale of LOCALES) {
    const doc = () => parseHTML(readFileSync(`${dist}${locale}/index.html`, 'utf8')).document;
    const slogan = SLOGANS[locale];
    const name = locale === 'en' ? NAME_MARK_EN.text : slogan.name!;

    it(`${locale}: the four items are the first four things in the hero, in that order`, () => {
      const head = doc().querySelector('.home-intro .home-intro-head')!;
      const kids = [...head.children].map((el) => `${el.tagName.toLowerCase()}.${el.className.split(' ')[0]}`);
      const expected = ['p.slogan-headline', ...(slogan.values ? ['ul.slogan-values'] : []), 'h1.home-name', 'div.home-mission'];
      expect(kids).toEqual(expected);
      // The head is the first block of the hero, before the rest and the table.
      const inner = doc().querySelector('.home-intro-inner')!;
      expect([...inner.children].map((el) => el.className.split(' ')[0])).toEqual(['home-intro-head', 'home-intro-body', 'home-table']);
    });

    it(`${locale}: the text reads in that order, with the site's own words`, () => {
      const text = doc().querySelector('.home-intro')!.textContent!.replace(/\s+/g, ' ');
      const parts = [
        slogan.headline.emphasis, slogan.headline.rest,
        ...(slogan.values ?? []),
        name,
        ...slogan.bridge,
      ];
      let at = -1;
      for (const part of parts) {
        const next = text.indexOf(part, at + 1);
        expect(next, `"${part}" is missing or out of order`).toBeGreaterThan(at);
        at = next;
      }
      // The rest of the column comes after the mission line.
      const d = doc();
      const rest = d.querySelector('.home-intro-body')!;
      expect(rest.querySelector('.home-quote'), 'the quoted value points').not.toBeNull();
      expect(rest.querySelector('.home-mission'), 'the mission line is not in the rest').toBeNull();
    });

    it(`${locale}: one h1, the name; the slogan before it is a paragraph`, () => {
      const d = doc();
      expect(d.querySelectorAll('h1')).toHaveLength(1);
      const h1 = d.querySelector('h1')!;
      expect(h1.classList.contains('home-name')).toBe(true);
      expect(h1.textContent!.trim()).toBe(name);
      expect(d.querySelector('.home-intro .slogan-headline')!.tagName).toBe('P');
      expect(d.querySelector('.home-intro')!.getAttribute('aria-labelledby')).toBe(h1.id);
      // No heading stands before the h1 in the hero.
      const before = [...d.querySelectorAll('.home-intro h1, .home-intro h2, .home-intro h3')];
      expect(before[0]).toBe(h1);
    });
  }

  it('the CSS does not move the four items: no `order` and no reverse direction in the hero head', () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, sel]) => /home-intro-head|slogan-headline|slogan-values|home-name|home-mission/.test(sel));
    expect(rules.length).toBeGreaterThan(5);
    for (const [, sel, body] of rules) expect(body, sel.trim()).not.toMatch(/(^|[;\s])order\s*:|-reverse/);
  });
});
