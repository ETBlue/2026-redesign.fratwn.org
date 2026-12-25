// The 國際夥伴交流 section of the home page (src/lib/alliance.ts): three columns,
// filled from the `alliance` field of each event.yaml.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { eventSchema } from '../src/content/schema';
import {
  ALLIANCE_KEYS, ALLIANCE_ITEMS, ALLIANCE_HEADING, ALLIANCE_MORE, ALLIANCE_LEDE, ALLIANCE_NAME, ALLIANCE_HEAD, ALLIANCE_COUNT,
  allianceColumns,
} from '../src/lib/alliance';
import { LOCALES } from '../src/lib/locale';

const root = fileURLToPath(new URL('..', import.meta.url));
const ev = (id: string, date: string, alliance?: string) => ({ id, data: { date, alliance } as never });

describe('the alliance field of an event', () => {
  const base = { date: '2026-01-01', section: 'domestic', gallery: ['a.jpg'] };
  it('is optional', () => expect(eventSchema.parse(base).alliance).toBeUndefined());
  it('takes tw, us or jp', () => {
    for (const k of ['tw', 'us', 'jp']) expect(eventSchema.parse({ ...base, alliance: k }).alliance).toBe(k);
  });
  it('refuses anything else', () => {
    expect(() => eventSchema.parse({ ...base, alliance: 'kr' })).toThrow();
    expect(() => eventSchema.parse({ ...base, alliance: ['us', 'jp'] })).toThrow();
  });
});

describe('allianceColumns', () => {
  const events = [
    ev('a', '2019-02-27', 'us'), ev('b', '2024-05-21', 'us'), ev('c', '2025-01-06', 'us'),
    ev('d', '2022-03-02', 'us'), ev('e', '2023-08-24', 'jp'), ev('f', '2026-05-02'), ev('g', '2020-01-01', 'jp'),
  ];
  const cols = allianceColumns(events);
  it('always gives the three columns, in the order Taiwan, the US, Japan', () => {
    expect(ALLIANCE_KEYS).toEqual(['tw', 'us', 'jp']);
    expect(cols.map((c) => c.key)).toEqual(['tw', 'us', 'jp']);
  });
  it('shows the newest events first, and at most ALLIANCE_ITEMS of them', () => {
    expect(ALLIANCE_ITEMS).toBe(3);
    expect(cols[1].items.map((e) => e.id)).toEqual(['c', 'b', 'd']);
    expect(cols[2].items.map((e) => e.id)).toEqual(['e', 'g']);
  });
  it('counts every event of the column, and finds its first year', () => {
    expect(cols[1].count).toBe(4);
    expect(cols[1].since).toBe(2019);
    expect(cols[2].count).toBe(2);
    expect(cols[2].since).toBe(2020);
  });
  it('gives an empty column when no event has the key', () => {
    expect(cols[0]).toEqual({ key: 'tw', items: [], count: 0, since: undefined });
  });
  it('leaves out events with no alliance field, and does not change the input', () => {
    expect(cols.flatMap((c) => c.items).some((e) => e.id === 'f')).toBe(false);
    expect(events[0].id).toBe('a');
  });
  it('a new event with the field takes the first place, with no other change', () => {
    const more = allianceColumns([...events, ev('new', '2027-03-01', 'jp')]);
    expect(more[2].items.map((e) => e.id)).toEqual(['new', 'e', 'g']);
    expect(more[2].count).toBe(3);
  });
});

describe('the labels', () => {
  it('exist in every locale, and none is empty', () => {
    for (const locale of LOCALES) {
      expect(ALLIANCE_HEADING[locale]).toBeTruthy();
      expect(ALLIANCE_LEDE[locale]).toBeTruthy();
      expect(ALLIANCE_COUNT[locale](7, 2019)).toMatch(/7.*2019|2019.*7/);
      for (const k of ALLIANCE_KEYS) {
        expect(ALLIANCE_NAME[k][locale]).toBeTruthy();
        expect(ALLIANCE_HEAD[k][locale]).toBeTruthy();
      }
    }
  });
  it('never say "Chinese", and say nothing about parties', () => {
    const all = JSON.stringify([ALLIANCE_HEADING, ALLIANCE_LEDE, ALLIANCE_NAME, ALLIANCE_HEAD]);
    expect(all).not.toMatch(/Chinese|政黨|政党|party/i);
  });
});

describe('the real events', () => {
  const dir = `${root}src/content/events`;
  const events = readdirSync(dir).map((id) => ({
    id,
    data: eventSchema.parse(yaml.load(readFileSync(`${dir}/${id}/event.yaml`, 'utf8'))),
  }));
  const cols = allianceColumns(events);
  it('fill every column', () => {
    for (const c of cols) expect(c.items, c.key).toHaveLength(ALLIANCE_ITEMS);
  });
  it('put each event in one column only', () => {
    const ids = cols.flatMap((c) => c.items.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

const dist = `${root}dist`;
const built = existsSync(`${dist}/zh-tw/index.html`);
describe.skipIf(!built)('dist/: the section on the home page', () => {
  for (const locale of LOCALES) {
    const html = built ? readFileSync(`${dist}/${locale}/index.html`, 'utf8') : '';
    const start = html.indexOf('<section class="home-alliance"');
    const section = html.slice(start, html.indexOf('</section>', start));
    const cols = section.split('<li class="ally-col').slice(1);

    it(`${locale}: has the heading and three columns, each with its events`, () => {
      expect(start).toBeGreaterThan(-1);
      expect(section).toContain(ALLIANCE_HEADING[locale]);
      expect(cols).toHaveLength(3);
      ALLIANCE_KEYS.forEach((k, i) => {
        expect(cols[i]).toContain(ALLIANCE_NAME[k][locale]);
        expect(cols[i].match(/<li class="ally-item/g)).toHaveLength(ALLIANCE_ITEMS);
      });
    });
    it(`${locale}: the lede links to the full international list, and the list exists`, () => {
      expect(section).toContain(`/${locale}/international/"`);
      expect(section).toContain(ALLIANCE_MORE[locale]);
      expect(existsSync(`${dist}/${locale}/international/index.html`)).toBe(true);
    });
    it(`${locale}: every item links to an event page that exists`, () => {
      // The lede's link to the full list is not an item; the test above checks it.
      const hrefs = [...section.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]).filter((h) => !h.endsWith(`/${locale}/international/`));
      expect(hrefs.length).toBeGreaterThanOrEqual(9);
      for (const href of hrefs) {
        const path = href.slice(href.indexOf(`/${locale}/events/`));
        expect(path, href).toMatch(new RegExp(`^/${locale}/events/[a-z0-9-]+/$`));
        expect(existsSync(`${dist}${path}index.html`), href).toBe(true);
      }
    });
    it(`${locale}: sits after the newest events and before 座上賓`, () => {
      expect(start).toBeGreaterThan(html.indexOf('class="home-events"'));
      expect(start).toBeLessThan(html.indexOf('id="guests"'));
    });
  }
  it('a title is shown in the language of the page when the event has that translation', () => {
    // 20260411 has en.md since the old site published its English text, so the
    // English home page no longer falls back to TW Mandarin for it.
    const en = readFileSync(`${dist}/en/index.html`, 'utf8');
    const section = en.slice(en.indexOf('<section class="home-alliance"'));
    expect(section).toMatch(/<a href="[^"]*2026-04-11-shield-of-democracy-forum\/">Shield of Democracy/);
    expect(section).not.toMatch(/<a href="[^"]*" lang="zh-Hant">「民主之盾/);
    const zh = readFileSync(`${dist}/zh-tw/index.html`, 'utf8');
    const zhSection = zh.slice(zh.indexOf('<section class="home-alliance"'));
    expect(zhSection).toMatch(/<a href="[^"]*">「民主之盾/);
  });
});

// A globe is a seat, and a seat is for a person: a country's column has
// none, and each person of 出訪交流 has one, as in 座上賓.
describe('seats are for people', () => {
  const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
  const home = readFileSync(new URL('../src/components/HomeGuests.astro', import.meta.url), 'utf8');

  it('a column of 國際夥伴交流 has a line and no seat', () => {
    expect(css).not.toMatch(/\.ally-col::(before|after)/);
    const col = css.match(/^\.ally-col \{[\s\S]*?\}/m)![0];
    expect(col).toContain('border-top: 2px solid var(--table)');
    // The line starts at the column's left edge: no transparent start.
    expect(col).toContain('border-image: linear-gradient(90deg, var(--table) calc(100% - var(--ally-gap)), transparent calc(100% - var(--ally-gap))) 1;');
    expect(css.match(/[^{}]*\{[^{}]*background: var\(--seat\)[^{}]*\}/g)!.filter((r) => r.includes('.ally-'))).toEqual([]);
  });

  it('a row of 出訪交流 is a guest row with a seat', () => {
    const list = home.slice(home.indexOf('<ul class="guest-abroad-list"'), home.indexOf('</ul>', home.indexOf('<ul class="guest-abroad-list"')));
    expect(list).toContain('<li class="guest">');
    expect(list).toContain('<span class="guest-seat" aria-hidden="true"></span>');
    expect(list).toContain('<a class="guest-name"');
    // No look of its own: the guest row's rules apply.
    expect(css).not.toMatch(/\.guest-abroad-list (li|a)\b/);
  });
});
