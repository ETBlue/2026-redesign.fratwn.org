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
import { HOME_CARD_SEATS, HOME_SEATS, HOME_TABLE, HOME_LIGHT } from '../src/lib/round-table';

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

  it.each(['zh-tw', 'ja'] as const)('%s: a list of six, in the source\'s order and words', (locale) => {
    const stage = doc(locale).querySelector('.home-intro .home-stage')!;
    expect(stage.classList.contains('has-cards')).toBe(true);
    const items = [...stage.querySelectorAll('.home-cards > ul.home-points > li')];
    expect(items.map((li) => li.textContent!.trim())).toEqual(VALUE_POINTS[locale]!.map(plain));
    expect(items).toHaveLength(6);
    // The page's own language: no other-language block.
    expect(stage.querySelector('[lang]')).toBeNull();
    // The picture comes first, then the points: the same order on a phone.
    expect([...stage.children].map((el) => el.className.split(' ')[0])).toEqual(['home-table', 'home-cards']);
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

  it('the ring lies on the floor: it is concentric with the ellipse the table stands on', () => {
    const { CX, CY, RX, RY, EDGE, RING_RX, RING_RY, RING_CY } = HOME_TABLE;
    expect(RING_CY).toBe(CY + EDGE);
    // Same proportions as the table, so the two ellipses are concentric and alike.
    expect(RING_RY / RING_RX).toBeCloseTo(RY / RX, 9);
    // The gap from the bottom ellipse to the ring is the same at the back and at the front.
    const bottomCy = CY + EDGE;
    const back = (bottomCy - RY) - (RING_CY - RING_RY);
    const front = (RING_CY + RING_RY) - (bottomCy + RY);
    expect(back).toBeCloseTo(front, 9);
    // Nothing is cut off: the ring and the front seats stay inside the 800 × 520 box.
    expect(RING_CY + RING_RY + 16).toBeLessThan(520);
    // No seat sits at the very top of the ring, so the ring's own line is the limit there.
    expect(RING_CY - RING_RY).toBeGreaterThan(16);
    // The built picture uses these numbers: both halves of the ring, and the table top.
    const d = doc('zh-tw');
    const orbits = [...d.querySelectorAll('.home-table .ht-orbit')].map((p) => p.getAttribute('d')!);
    expect(orbits).toHaveLength(2);
    for (const path of orbits) expect(path.startsWith(`M${CX - RING_RX} ${RING_CY}A`), path).toBe(true);
    expect(d.querySelector(`.home-table ellipse[cx="${CX}"][cy="${CY}"][rx="${RX}"][ry="${RY}"]`)).not.toBeNull();
    // The seats sit on the ring: the two middle seats are level with its centre.
    const ys = [...d.querySelectorAll('.home-table .rt-seat')].map((e) => Number(e.getAttribute('cy')) + Number(e.getAttribute('r')) * 0.8);
    expect(ys.filter((y) => Math.abs(y - RING_CY) < 1)).toHaveLength(2);
  });

  it('one projection: all seats have the same radius and the same shadow, and each number stands on its seat', () => {
    const d = doc('zh-tw');
    const seats = [...d.querySelectorAll('.home-table .rt-seat')].map((c) => ({
      x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')), r: Number(c.getAttribute('r')),
    }));
    expect(seats).toHaveLength(6);
    expect(new Set(seats.map((s) => s.r)).size).toBe(1);
    expect(seats[0].r).toBeGreaterThanOrEqual(10);
    const shadows = [...d.querySelectorAll('.home-table .ht-seat-shadow')];
    expect(new Set(shadows.map((e) => `${e.getAttribute('rx')} ${e.getAttribute('ry')}`)).size).toBe(1);
    // Each shadow lies the same way under its seat.
    const offsets = shadows.map((e, i) => +(Number(e.getAttribute('cy')) - seats[i].y).toFixed(1));
    expect(new Set(offsets).size).toBe(1);
    // One light for the whole picture: every shadow falls the same way, as far as its object is high.
    const fall = (h: number) => ({ x: +(h * HOME_LIGHT.dx).toFixed(1), y: +(h * HOME_LIGHT.dy).toFixed(1) });
    const r = seats[0].r;
    const ground = seats.map((s) => ({ x: s.x, y: +(s.y + r * 0.8).toFixed(1) }));
    shadows.forEach((e, i) => {
      expect(Number(e.getAttribute('cx')), 'seat shadow x').toBeCloseTo(ground[i].x + fall(r).x, 0);
      expect(Number(e.getAttribute('cy')), 'seat shadow y').toBeCloseTo(ground[i].y + fall(r).y, 0);
    });
    // The seat's shadow is a flat ellipse in the projection of the ring and the table.
    const { CX, CY, RX, RY, EDGE } = HOME_TABLE;
    expect(Number(shadows[0].getAttribute('ry')) / Number(shadows[0].getAttribute('rx'))).toBeCloseTo(RY / RX, 1);
    // The table's shadow falls the same way, from the height of its wall.
    const floor = d.querySelector('.home-table .ht-floor')!;
    expect(Number(floor.getAttribute('cx'))).toBeCloseTo(CX + fall(EDGE).x, 0);
    expect(Number(floor.getAttribute('cy'))).toBeCloseTo(CY + EDGE + fall(EDGE).y, 0);
    expect(HOME_LIGHT.dx).toBeGreaterThan(0);
    expect(HOME_LIGHT.dy).toBeGreaterThan(0);
    // Depth is shown by order, not by size: three seats are drawn before the table, three after.
    const html = d.querySelector('.home-table .ht-scene')!.innerHTML;
    const top = html.indexOf('url(#ht-top)"', html.indexOf('</defs>'));
    const at = [...html.matchAll(/class="rt-seat"/g)].map((m) => m.index!);
    expect(at.filter((i) => i < top)).toHaveLength(3);
    expect(at.filter((i) => i > top)).toHaveLength(3);
    const nums = [...d.querySelectorAll('.home-table-art .ht-num')].map((n) => {
      const m = n.getAttribute('style')!.match(/left:([\d.]+)%;top:([\d.]+)%/)!;
      return { x: (Number(m[1]) / 100) * 800, y: (Number(m[2]) / 100) * 520 };
    });
    for (const n of nums) expect(seats.some((s) => Math.abs(s.x - n.x) < 1 && Math.abs(s.y - n.y) < 1), JSON.stringify(n)).toBe(true);
  });

  it('en: the six points are the draft translation, in order', () => {
    const hero = doc('en').querySelector('.home-intro')!;
    const items = [...hero.querySelectorAll('.home-stage.has-cards .home-cards > ul.home-points > li')];
    expect(items.map((li) => li.textContent!.trim())).toEqual([
      'Solve problems in a steady and practical way',
      'Pursue progress with a sustainable, long-term mindset',
      'Respect individual rights; equal opportunity for everyone',
      'Defend free markets; reduce government intervention',
      'Oppose radicalism and subversion',
      'Oppose communist totalitarian dictatorship',
    ]);
    expect(VALUE_POINTS_EN_DRAFT.map(plain)).toEqual(items.map((li) => li.textContent!.trim()));
    // No TW Mandarin text in the English hero, but for the name.
    for (const el of hero.querySelectorAll('[lang|="zh"]')) expect(el.closest('.home-name'), el.textContent!).not.toBeNull();
  });

  it('the draft is kept apart: VALUE_POINTS has no en; the draft shows at the table only, on the home page and on the first 保守價值 tab', () => {
    expect(VALUE_POINTS.en).toBeUndefined();
    for (const page of ['en/index.html', 'en/conservative-values/index.html']) {
      const html = readFileSync(`${dist}${page}`, 'utf8');
      expect(html.split('Oppose radicalism and subversion').length - 1, page).toBe(1);
    }
    for (const page of ['en/conservative-values/left-or-right/index.html', 'en/conservative-values/daily-news/index.html']) {
      expect(readFileSync(`${dist}${page}`, 'utf8'), page).not.toContain('Oppose radicalism and subversion');
    }
  });

  // Removed from the hero: the caption of the points, the founding line, the guests line.
  it.each(LOCALES)('%s: the hero has no caption, no source link, no founding line and no guests line', (locale) => {
    const hero = doc(locale).querySelector('.home-intro')!;
    expect(hero.querySelector('figcaption, blockquote, .home-cards-cap, .home-cards-draft, .home-meta, .home-founding, .home-guest-fact')).toBeNull();
    const text = hero.textContent!;
    for (const gone of ['摘自本會', '本会「保守的価値」より', 'From our page on conservative values', 'draft translation',
      '2018.12.10', '福和會宣布創立記者會', '座上賓來自', 'からの来賓', 'Our guests come from']) expect(text, gone).not.toContain(gone);
    const hrefs = [...hero.querySelectorAll('a')].map((a) => a.getAttribute('href')!);
    // No source link under the table: the only link to 保守價值 is the first button.
    expect(hrefs.filter((h) => /conservative-values/.test(h))).toHaveLength(1);
    expect(hero.querySelector('.home-stage a')).toBeNull();
    expect(hrefs.some((h) => h.startsWith('#guests'))).toBe(false);
    // What is left to click: the two buttons.
    expect(hrefs).toHaveLength(2);
    // The guests section further down the page keeps its own text.
    expect(doc(locale).getElementById('guests')).not.toBeNull();
  });

  it('ja: the slogan breaks by phrase', () => {
    expect(css).toMatch(/\.slogan-headline:lang\(ja\) \{ word-break: auto-phrase; text-wrap: balance; \}/);
  });

  it('every locale has the same two columns: text to table is 1 to 3, with a least text width', () => {
    // Two columns from 720 px (list layout) and in cards mode: the same tracks in both.
    const tracks = [...css.matchAll(/grid-template-columns: ([^;]+);/g)].map((m) => m[1]).filter((t) => t.includes('--hero-text-min'));
    expect(tracks).toEqual(['minmax(var(--hero-text-min), 1fr) minmax(0, 3fr)', 'minmax(var(--hero-text-min), 1fr) minmax(0, 3fr)']);
    expect(css).toMatch(/\.home-intro-inner \{[^}]*--hero-text-min: 268px;/);
    // No locale has its own column width or its own breakpoint for the cards.
    expect(css).not.toMatch(/--head-w/);
    expect(css).not.toMatch(/\.home-intro:(not\()?:?lang\([a-z]+\)\)? \.home-intro-inner/);
    // One picture width for every locale.
    expect([...css.matchAll(/--a: /g)]).toHaveLength(1);
  });

  it('the hero stays inside the page grid: no rule pulls the stage out to the window\'s edge', () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel]) => /\.home-stage/.test(sel));
    for (const [, sel, body] of rules) expect(body, sel.trim()).not.toMatch(/margin-(right|left|inline)[^;]*100vw/);
  });
});

describe.skipIf(!existsSync(dist))('the hero\'s links', () => {
  for (const locale of LOCALES) {
    const doc = () => parseHTML(readFileSync(`${dist}${locale}/index.html`, 'utf8')).document;
    it(`${locale}: one primary and one secondary button, in one row: the values, then about, with the main menu's labels`, () => {
      const hero = doc().querySelector('.home-intro')!;
      expect(hero.querySelectorAll('.home-links')).toHaveLength(1);
      const buttons = [...hero.querySelectorAll('.home-links a')];
      expect(buttons.map((a) => a.getAttribute('href')!.replace(/^.*\/(zh-tw|ja|en)\//, ''))).toEqual(['conservative-values/', 'about/']);
      const menu = [...doc().querySelectorAll('.site-nav a')].map((a) => a.textContent!.trim());
      for (const b of buttons) expect(menu).toContain(b.textContent!.trim());
      // No other button-shaped link in the hero.
      expect(hero.querySelector('.rt-more')).toBeNull();
    });
    it(`${locale}: every page is linked once from the hero`, () => {
      const hrefs = [...doc().querySelectorAll('.home-intro a')].map((a) => a.getAttribute('href'));
      expect(new Set(hrefs).size).toBe(hrefs.length);
    });
  }
  it('the first button is the primary one in the CSS', () => {
    expect(css).toMatch(/\.home-links a:first-child \{[^}]*background: var\(--table\);/);
  });
});

describe('section headings', () => {
  const rule = (sel: string) => css.split('\n').join(' ').match(new RegExp(`${sel.replace(/[.:]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';
  it('no seat stands before a section heading: a short rule opens it', () => {
    const before = rule('.block-title::before');
    expect(before).toContain('height: 2px');
    expect(before).toContain('var(--table)');
    expect(before).not.toMatch(/var\(--seat\)|border-radius/);
    expect(css).not.toMatch(/\.card-guests-label::before/);
  });
  it('the seat still marks the current item of a submenu and a list item', () => {
    expect(css).toContain('.tab-strip a[aria-current="page"]::before { background: var(--seat); }');
    expect(css).toMatch(/\.about-points li::before \{[^}]*var\(--seat\)/);
  });

  // These two read dist/. The deploy runs the tests before the build, so they skip when dist/ is missing.
  it.skipIf(!existsSync(dist))('the name row is the banner: white name, 45 degree stripes cut out of two corners, no logo, and no switch', () => {
    const css = readFileSync('src/styles/base.css', 'utf8');
    const rule = css.match(/\nh1\.home-name\.home-name-mark \{[^}]*\}/)![0];
    // The stripes are cut out of the block: a mask of two layers, one for each corner. No stripe has a colour of its own.
    expect(rule).toContain('mask-image: linear-gradient(45deg, var(--bn-cut)), linear-gradient(225deg, var(--bn-cut));');
    expect(rule).toContain('mask-composite: intersect;');
    expect(rule).toContain('background: var(--banner);');
    expect(rule.match(/#fff/g)).toHaveLength(1);
    expect(rule).toContain('color: #fff');
    expect(css).not.toMatch(/data-hero/);
    for (const locale of LOCALES) {
      const html = readFileSync(`dist/${locale}/index.html`, 'utf8');
      expect(html).not.toContain('fra-hero');
      const h1 = parseHTML(html).document.querySelector('h1.home-name')!;
      expect(h1.querySelector('img')).toBeNull();
    }
  });

  it.skipIf(!existsSync(dist))('the seats are flat shaded: a highlight, a base and a shade, each with a hard edge', () => {
    const d = parseHTML(readFileSync("dist/zh-tw/index.html", "utf8")).document;
    const stops = [...d.querySelectorAll('#ht-sphere stop')].map((x) => x.getAttribute('style')!.match(/--sv-sphere-(\d)/)![1]);
    expect(stops).toEqual(['0', '0', '1', '1', '2']);
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    const seats = tokens.match(/--seat: [^;]*;/g)!;
    expect(seats).toHaveLength(1);
    for (const x of seats) expect(x).toMatch(/var\(--sv-pewter-0\) 0 78%, transparent 100%\), radial-gradient\(55% 55% at 39% 35%, var\(--sv-pewter-1\) 0 93%, var\(--sv-pewter-2\) 100%\)/);
  });
});
