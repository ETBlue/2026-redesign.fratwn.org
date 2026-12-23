// The reading order of the home hero: the slogan, the values, the name, the
// mission line. It reads dist/, so run `npm run build` first.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { SLOGANS } from '../src/lib/slogan';
import { NAME_MARK_EN } from '../src/lib/brand';
import { LOCALES } from '../src/lib/locale';
import { VALUE_POINTS } from '../src/lib/value-points';
import { QUOTE_SOURCE } from '../src/lib/home';
import { guestsByPlace, PLACE_LABEL, HOME_GUESTS_HEADING } from '../src/lib/at-the-table';
import { HOME_CARD_SEATS, HOME_SEATS, seatAngles } from '../src/lib/round-table';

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
      // The hero's three parts, in reading order: the head, the stage (the
      // table and the six points at it), the foot (meta row and buttons).
      const inner = doc().querySelector('.home-intro-inner')!;
      expect([...inner.children].map((el) => el.className.split(' ')[0])).toEqual(['home-intro-head', 'home-stage', 'home-intro-foot']);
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
      // The mission line is in the head only.
      const d = doc();
      expect(d.querySelectorAll('.home-intro .home-mission')).toHaveLength(1);
      expect(d.querySelector('.home-stage .home-mission, .home-intro-foot .home-mission')).toBeNull();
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

  it('the CSS does not move the hero\'s three parts either', () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel]) => /home-stage|home-intro-foot|home-quote|home-points|home-links|home-meta/.test(sel));
    expect(rules.length).toBeGreaterThan(8);
    for (const [, sel, body] of rules) expect(body, sel.trim()).not.toMatch(/(^|[;\s])order\s*:|-reverse/);
  });
});

// The six value points stand at the table. They are the NPO's own text.
describe.skipIf(!existsSync(dist))('the six value points at the table', () => {
  const doc = (locale: string) => parseHTML(readFileSync(`${dist}${locale}/index.html`, 'utf8')).document;
  const plain = (point: readonly (string | { strong: string })[]) => point.map((r) => (typeof r === 'string' ? r : r.strong)).join('');

  it.each(['zh-tw', 'ja'] as const)('%s: a list of six, in the source\'s order and words, inside a quotation with its source link', (locale) => {
    const stage = doc(locale).querySelector('.home-intro .home-stage')!;
    expect(stage.classList.contains('has-cards')).toBe(true);
    const quote = stage.querySelector('figure.home-quote')!;
    const items = [...quote.querySelectorAll('blockquote > ul.home-points > li')];
    expect(items.map((li) => li.textContent!.trim())).toEqual(VALUE_POINTS[locale]!.map(plain));
    expect(items).toHaveLength(6);
    // The caption says where the six are quoted from, links there, and comes
    // before the list, so it is read together with the points.
    const source = quote.querySelectorAll('figcaption.home-cards-cap a');
    expect(source).toHaveLength(1);
    expect(source[0].getAttribute('href')).toMatch(/\/conservative-values\/$/);
    expect(source[0].textContent).toBe(QUOTE_SOURCE[locale]);
    expect([...quote.children].map((el) => el.tagName)).toEqual(['FIGCAPTION', 'BLOCKQUOTE']);
    // The page's own language: no other-language block.
    expect(quote.querySelector('[lang]')).toBeNull();
    // The picture comes first, then the points: the same order on a phone.
    expect([...stage.children].map((el) => el.className.split(' ')[0])).toEqual(['home-table', 'home-quote']);
  });

  it.each(LOCALES)('%s: six seats of the table carry a hairline and a number, one for each item', (locale) => {
    expect(doc(locale).querySelectorAll('.home-table .ht-tie')).toHaveLength(6);
    const nums = [...doc(locale).querySelectorAll('.home-table-art .ht-num')];
    expect(nums.map((n) => n.textContent)).toEqual(['1', '2', '3', '4', '5', '6']);
    // The list items take the same numbers from a CSS counter, in the same order.
    expect(css).toMatch(/\.home-points li::before \{ content: counter\(seat\)/);
  });

  it('the six seats are real seats: three on the left, three on the right', () => {
    const all = seatAngles(HOME_SEATS).map((a) => (a + 360) % 360);
    expect(HOME_CARD_SEATS).toHaveLength(6);
    for (const a of HOME_CARD_SEATS) expect(all, `${a}°`).toContain(a);
    const side = HOME_CARD_SEATS.map((a) => Math.sign(Math.round(Math.cos((a * Math.PI) / 180) * 1000)));
    expect(side).toEqual([-1, -1, -1, 1, 1, 1]);
  });

  it('en: no TW Mandarin block in the hero; the six seats hold the places the guests come from', () => {
    const d = doc('en');
    const hero = d.querySelector('.home-intro')!;
    expect(hero.querySelector('.home-quote, blockquote')).toBeNull();
    for (const point of VALUE_POINTS['zh-tw']!) expect(hero.textContent).not.toContain(plain(point));
    // Nothing in the hero is marked as TW Mandarin except the founding line, if it has no English.
    for (const el of hero.querySelectorAll('[lang|="zh"]')) expect(el.closest('.home-founding, .home-name'), el.textContent!).not.toBeNull();

    const stage = hero.querySelector('.home-stage')!;
    expect(stage.classList.contains('has-cards')).toBe(true);
    const places = guestsByPlace().map((g) => g.place);
    expect(places).toHaveLength(6);
    const links = [...stage.querySelectorAll('.home-places ul.home-points > li > a')];
    // The site's own labels, in the order of the guests section.
    expect(links.map((a) => a.textContent)).toEqual(places.map((p) => PLACE_LABEL[p].en));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(places.map((p) => `#guests-${p}`));
    // Each link leads to a group that is on the page.
    for (const p of places) expect(d.getElementById(`guests-${p}`), p).not.toBeNull();
    const cap = stage.querySelectorAll('.home-cards-cap a');
    expect(cap).toHaveLength(1);
    expect(cap[0].getAttribute('href')).toBe('#guests');
    expect(cap[0].textContent).toBe(HOME_GUESTS_HEADING.en);
    // The places stand at the table, so the meta row does not repeat them.
    expect(hero.querySelector('.home-guest-fact')).toBeNull();
  });

  it('ja: the slogan is 40 px from 720 px, and breaks by phrase', () => {
    expect(css).toMatch(/@media \(min-width: 720px\) \{ \.home-intro \.slogan-headline:lang\(ja\) \{ font-size: 40px; \} \}/);
    expect(css).toMatch(/\.slogan-headline:lang\(ja\) \{ word-break: auto-phrase; text-wrap: balance; \}/);
  });

  it('the hero stays inside the page grid: no rule pulls the stage out to the window\'s edge', () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel]) => /\.home-stage/.test(sel));
    for (const [, sel, body] of rules) expect(body, sel.trim()).not.toMatch(/margin-(right|left|inline)[^;]*100vw/);
  });
});

describe.skipIf(!existsSync(dist))('the hero\'s links', () => {
  for (const locale of LOCALES) {
    const doc = () => parseHTML(readFileSync(`${dist}${locale}/index.html`, 'utf8')).document;
    it(`${locale}: one primary and one secondary button, in one row: about, then the members`, () => {
      const hero = doc().querySelector('.home-intro')!;
      expect(hero.querySelectorAll('.home-links')).toHaveLength(1);
      const buttons = [...hero.querySelectorAll('.home-links a')];
      expect(buttons.map((a) => a.getAttribute('href')!.replace(/^.*\/(zh-tw|ja|en)\//, ''))).toEqual(['about/', 'about/roster/']);
      // No other button-shaped link in the hero.
      expect(hero.querySelector('.rt-more')).toBeNull();
    });
    it(`${locale}: every page is linked once from the hero`, () => {
      const hrefs = [...doc().querySelectorAll('.home-intro a')].map((a) => a.getAttribute('href'));
      expect(new Set(hrefs).size).toBe(hrefs.length);
    });
    it(`${locale}: the founding date and the guests line share one meta row`, () => {
      const meta = doc().querySelector('.home-intro-foot .home-meta')!;
      // en shows the guests' places at the table instead (see above).
      if (locale === 'en') return expect(meta.querySelector('.home-founding')).not.toBeNull();
      expect(meta.querySelector('.home-guest-fact a')!.getAttribute('href')).toBe('#guests');
      expect(doc().querySelectorAll('.home-intro .home-guest-fact')).toHaveLength(1);
    });
  }
  it('the first button is the primary one in the CSS', () => {
    expect(css).toMatch(/\.home-links a:first-child \{[^}]*background: linear-gradient/);
  });
});
