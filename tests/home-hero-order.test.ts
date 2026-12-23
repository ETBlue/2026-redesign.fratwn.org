// The reading order of the home hero: the slogan, the values, the name, the
// mission line. It reads dist/, so run `npm run build` first.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { SLOGANS } from '../src/lib/slogan';
import { NAME_MARK_EN } from '../src/lib/brand';
import { LOCALES } from '../src/lib/locale';
import { VALUE_POINTS, VALUE_POINTS_EN_DRAFT } from '../src/lib/value-points';
import { QUOTE_SOURCE, QUOTE_DRAFT_NOTE } from '../src/lib/home';
import { HOME_CARD_SEATS, HOME_SEATS } from '../src/lib/round-table';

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
    expect(QUOTE_SOURCE['zh-tw']).toBe('摘自本會〈保守價值〉');
    expect([...quote.children].map((el) => el.tagName)).toEqual(['FIGCAPTION', 'BLOCKQUOTE']);
    // The page's own language: no other-language block, and no draft note.
    expect(quote.querySelector('[lang]')).toBeNull();
    expect(quote.querySelector('figcaption')!.textContent!.trim()).toBe(QUOTE_SOURCE[locale]);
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

  it('the table has six seats, one for each value point, and no other seat', () => {
    expect(HOME_SEATS).toBe(6);
    expect(HOME_CARD_SEATS).toHaveLength(HOME_SEATS);
    for (const locale of ['zh-tw', 'ja'] as const) expect(VALUE_POINTS[locale], locale).toHaveLength(HOME_SEATS);
    expect(VALUE_POINTS_EN_DRAFT).toHaveLength(HOME_SEATS);
    for (const locale of LOCALES) {
      const d = doc(locale);
      // Every seat in the picture has one hairline, one number and one list item.
      expect(d.querySelectorAll('.home-table .rt-seat'), locale).toHaveLength(HOME_SEATS);
      expect(d.querySelectorAll('.home-table .ht-tie'), locale).toHaveLength(HOME_SEATS);
      expect(d.querySelectorAll('.home-table-art .ht-num'), locale).toHaveLength(HOME_SEATS);
      expect(d.querySelectorAll('.home-stage .home-points > li'), locale).toHaveLength(HOME_SEATS);
    }
  });

  it('the six seats stand evenly around the table: three on the left, three on the right', () => {
    const sorted = [...HOME_CARD_SEATS].sort((a, b) => a - b);
    sorted.forEach((a, i) => expect((sorted[(i + 1) % 6] - a + 360) % 360, `after ${a}°`).toBe(60));
    const side = HOME_CARD_SEATS.map((a) => Math.sign(Math.round(Math.cos((a * Math.PI) / 180) * 1000)));
    expect(side).toEqual([-1, -1, -1, 1, 1, 1]);
    // On each side, in reading order, from the back of the table to the front.
    const depth = HOME_CARD_SEATS.map((a) => Math.round(Math.sin((a * Math.PI) / 180) * 1000));
    expect(depth.slice(0, 3)).toEqual([...depth.slice(0, 3)].sort((a, b) => a - b));
    expect(depth.slice(3)).toEqual([...depth.slice(3)].sort((a, b) => a - b));
  });

  it('a seat nearer the viewer is drawn larger, and each number stands on its seat', () => {
    const d = doc('zh-tw');
    const seats = [...d.querySelectorAll('.home-table .rt-seat')].map((c) => ({
      x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')), r: Number(c.getAttribute('r')),
    }));
    const byDepth = [...seats].sort((a, b) => a.y - b.y);
    for (let i = 1; i < byDepth.length; i++) expect(byDepth[i].r).toBeGreaterThanOrEqual(byDepth[i - 1].r);
    expect(byDepth[5].r).toBeGreaterThan(byDepth[0].r);
    const nums = [...d.querySelectorAll('.home-table-art .ht-num')].map((n) => {
      const m = n.getAttribute('style')!.match(/left:([\d.]+)%;top:([\d.]+)%/)!;
      return { x: (Number(m[1]) / 100) * 800, y: (Number(m[2]) / 100) * 520 };
    });
    for (const n of nums) expect(seats.some((s) => Math.abs(s.x - n.x) < 1 && Math.abs(s.y - n.y) < 1), JSON.stringify(n)).toBe(true);
  });

  it('en: the six points are the draft translation, in order, and the caption says so', () => {
    const hero = doc('en').querySelector('.home-intro')!;
    const quote = hero.querySelector('.home-stage.has-cards figure.home-quote')!;
    const items = [...quote.querySelectorAll('blockquote > ul.home-points > li')];
    expect(items.map((li) => li.textContent!.trim())).toEqual([
      'Solve problems in a steady and practical way',
      'Pursue progress with a sustainable, long-term mindset',
      'Respect individual rights; equal opportunity for everyone',
      'Defend free markets; reduce government intervention',
      'Oppose radicalism and subversion',
      'Oppose communist totalitarian dictatorship',
    ]);
    expect(VALUE_POINTS_EN_DRAFT.map(plain)).toEqual(items.map((li) => li.textContent!.trim()));
    const cap = quote.querySelector('figcaption.home-cards-cap')!;
    const links = cap.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toMatch(/\/conservative-values\/$/);
    expect(links[0].textContent).toBe(QUOTE_SOURCE.en);
    expect(cap.textContent!.replace(/\s+/g, ' ').trim()).toBe(`${QUOTE_SOURCE.en} · ${QUOTE_DRAFT_NOTE}`);
    expect(QUOTE_DRAFT_NOTE).toBe('draft translation');
    // No TW Mandarin block: only the founding line may be marked as TW Mandarin.
    for (const el of hero.querySelectorAll('[lang|="zh"]')) expect(el.closest('.home-founding, .home-name'), el.textContent!).not.toBeNull();
  });

  it('the draft is kept apart: VALUE_POINTS has no en, and zh-tw and ja show no draft note', () => {
    expect(VALUE_POINTS.en).toBeUndefined();
    for (const locale of ['zh-tw', 'ja']) {
      expect(doc(locale).querySelector('.home-intro .home-cards-draft'), locale).toBeNull();
      expect(doc(locale).querySelector('.home-intro')!.textContent, locale).not.toContain(QUOTE_DRAFT_NOTE);
    }
    // The 保守價值 page's English hero keeps the quotation, not the draft.
    const values = readFileSync(`${dist}en/conservative-values/index.html`, 'utf8');
    expect(values).not.toContain('Oppose radicalism and subversion');
  });

  it('ja: the slogan is 30 to 40 px on two lines, and breaks by phrase', () => {
    expect(css).toContain('@media (min-width: 720px) { .home-intro:lang(ja) { --sl-fs: clamp(30px, 3.7vw, 40px); } }');
    expect(css).toContain('@media (min-width: 1200px) { .home-intro:lang(ja) { --sl-fs: 34px; } }');
    expect(css).toMatch(/\.home-intro:lang\(ja\) \{ --head-w: 384px;/);
    expect(css).toMatch(/\.slogan-headline:lang\(ja\) \{ word-break: auto-phrase; text-wrap: balance; \}/);
  });

  it('cards mode is one set of rules, given to zh-tw from 1000 px and to ja and en from 1200 px', () => {
    const block = (media: string) => {
      const at = css.indexOf(`@media (min-width: ${media}) {\n  .home-intro`);
      expect(at, media).toBeGreaterThan(-1);
      return css.slice(at, css.indexOf('\n}\n', at)).split('\n').slice(1).join('\n');
    };
    const zh = block('1000px');
    const others = block('1200px');
    expect(zh).toContain('.home-intro:lang(zh) .home-points li:nth-child(6)');
    expect(others.replaceAll('.home-intro:not(:lang(zh))', '.home-intro:lang(zh)')).toBe(zh);
  });

  it('the caption of the cards stands on the slogan\'s first line: both use --sl-fs and --sl-lh', () => {
    expect(css).toContain('font-size: var(--sl-fs); line-height: var(--sl-lh);');
    expect(css).toContain('--cap-top: calc(var(--sl-fs) * (var(--sl-lh) / 2 + .36) - 18.5px);');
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
      expect(meta.querySelector('.home-guest-fact a')!.getAttribute('href')).toBe('#guests');
      expect(doc().querySelectorAll('.home-intro .home-guest-fact')).toHaveLength(1);
    });
  }
  it('the first button is the primary one in the CSS', () => {
    expect(css).toMatch(/\.home-links a:first-child \{[^}]*background: linear-gradient/);
  });
});
