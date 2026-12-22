// Every guest in src/lib/at-the-table.ts must be backed by the words of the
// event report it was taken from. See the header of that file.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import {
  GUESTS, PLACE_EVIDENCE, PLACE_ORDER, guestsForEvent, guestsByPlace, roleText, ofKind, type Guest,
} from '../src/lib/at-the-table';

const prose = (event: string) =>
  readFileSync(`src/content/events/${event}/zh-tw.md`, 'utf8').replace(/\r/g, '');

describe('GUESTS, checked against the event reports', () => {
  it('is not empty', () => {
    expect(GUESTS.length).toBeGreaterThan(20);
  });

  for (const g of GUESTS) {
    describe(`${g.event} ${g.name}`, () => {
      it('names an event that exists', () => {
        expect(existsSync(`src/content/events/${g.event}/zh-tw.md`)).toBe(true);
      });
      it('quotes the report exactly', () => {
        expect(prose(g.event)).toContain(g.source);
      });
      it('takes the name from the quote', () => {
        expect(g.source).toContain(g.name);
      });
      it('takes every piece of the role from the quote', () => {
        expect(g.role.length).toBeGreaterThan(0);
        for (const piece of g.role) expect(g.source).toContain(piece);
      });
      it('takes the Latin name from the quote, if it has one', () => {
        if (g.latin) expect(g.source).toContain(g.latin);
      });
      it('is a guest only if nobody went to call on them', () => {
        const visited = /拜訪|拜會/.test(g.source);
        if (g.kind === 'guest') expect(visited).toBe(false);
        else expect(visited || prose(g.event).includes('率團')).toBe(true);
      });
      it('has a place the quote names', () => {
        expect(PLACE_EVIDENCE[g.place].some((w) => g.source.includes(w))).toBe(true);
      });
    });
  }

  it('lists one person once per event', () => {
    const keys = GUESTS.map((g) => `${g.event}/${g.name}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('is ordered newest event first', () => {
    const events = GUESTS.map((g) => g.event);
    expect([...events].sort().reverse()).toEqual(events);
  });
});

describe('helpers', () => {
  const g = (event: string, name: string, place: Guest['place']): Guest =>
    ({ event, name, role: ['r'], place, kind: 'guest', source: name });

  it('guestsForEvent keeps only that event, in order', () => {
    const list = [g('2', 'a', 'us'), g('1', 'b', 'jp'), g('2', 'c', 'tw')];
    expect(guestsForEvent('2', list).map((x) => x.name)).toEqual(['a', 'c']);
    expect(guestsForEvent('9', list)).toEqual([]);
  });

  it('roleText joins the pieces with nothing between', () => {
    expect(roleText({ ...g('1', 'a', 'tw'), role: ['內政部', '次長'] })).toBe('內政部次長');
  });

  it('guestsByPlace groups in PLACE_ORDER, drops empty places, keeps each person once', () => {
    const list = [g('3', 'a', 'tw'), g('2', 'b', 'us'), g('1', 'a', 'tw'), g('1', 'c', 'jp')];
    const groups = guestsByPlace(list);
    expect(groups.map((x) => x.place)).toEqual(['us', 'jp', 'tw']);
    expect(groups.find((x) => x.place === 'tw')!.guests.map((x) => x.event)).toEqual(['3']);
  });

  it('guestsByPlace leaves out people met abroad by default', () => {
    const names = guestsByPlace().flatMap((x) => x.guests.map((y) => y.name));
    for (const g of ofKind('abroad')) expect(names).not.toContain(g.name);
    expect(names).toContain('岩崎茂');
  });

  it('keeps the hosts of the 2023 visit to Japan out of the guests', () => {
    const abroad = ofKind('abroad').map((x) => x.name);
    expect(abroad).toEqual(expect.arrayContaining(['高市早苗', '門川大作', '三日月大造']));
  });

  it('PLACE_ORDER covers every place once', () => {
    expect([...PLACE_ORDER].sort()).toEqual(Object.keys(PLACE_EVIDENCE).sort());
  });
});
