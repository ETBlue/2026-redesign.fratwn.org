// The 大事紀 list as data: entries, years, and the event page of each entry.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseTimeline, mergeTimeline, timelineYears, eventIdFor, dayOfYear, ENTRY_EVENT, ORGANISATION_ENTRIES, SAME_ENTRY , yearParts, OPEN_YEARS, MORE_LABEL, isPhotograph, pickPicture, NOT_PHOTOGRAPHS } from '../src/lib/about-timeline';

const md = (locale: string) => readFileSync(fileURLToPath(new URL(`../src/content/pages/about/${locale}.md`, import.meta.url)), 'utf8');
const eventDir = fileURLToPath(new URL('../src/content/events/', import.meta.url));
const eventIds = new Set(readdirSync(eventDir).filter((d) => existsSync(`${eventDir}${d}/event.yaml`)));
const eventTitle = (id: string) => readFileSync(`${eventDir}${id}/zh-tw.md`, 'utf8').match(/^title:\s*"?(.*?)"?\s*$/m)![1];

describe('parseTimeline', () => {
  it('reads date, text and a key for each line', () => {
    expect(parseTimeline('---\ntitle: x\n---\n\n- **2019.02.27~03.02** A\n- **2020.2.10** B\n- **2020.2.10** C\n')).toEqual([
      { key: '2019-02-27#0', iso: '2019-02-27', date: '2019.02.27~03.02', text: 'A' },
      { key: '2020-02-10#0', iso: '2020-02-10', date: '2020.2.10', text: 'B' },
      { key: '2020-02-10#1', iso: '2020-02-10', date: '2020.2.10', text: 'C' },
    ]);
  });
  it('refuses a list line it cannot read', () => {
    expect(() => parseTimeline('- no date here')).toThrow(/cannot read/);
  });
  it('the three files: 45, 37 and 31 entries', () => {
    expect(parseTimeline(md('zh-tw'))).toHaveLength(45);
    expect(parseTimeline(md('en'))).toHaveLength(37);
    expect(parseTimeline(md('ja'))).toHaveLength(31);
  });
});

describe('mergeTimeline', () => {
  const full = parseTimeline('- **2020.01.01** 甲\n- **2021.01.01** 乙\n- **2022.01.17** 丙\n');
  it('uses the own wording where there is one, the full list wording with lang where not', () => {
    const own = parseTimeline('- **2020.1.1** A\n');
    expect(mergeTimeline(full, own)).toEqual([
      { key: '2020-01-01#0', iso: '2020-01-01', date: '2020.1.1', text: 'A' },
      { key: '2021-01-01#0', iso: '2021-01-01', date: '2021.01.01', text: '乙', lang: 'zh-Hant' },
      { key: '2022-01-17#0', iso: '2022-01-17', date: '2022.01.17', text: '丙', lang: 'zh-Hant' },
    ]);
  });
  it('keeps an entry only this locale has, and ties an entry under another date to its full-list entry', () => {
    const own = parseTimeline('- **2019.05.05** only here\n- **2022.01.07** C\n');
    const merged = mergeTimeline(full, own, { '2022-01-07#0': '2022-01-17#0' });
    expect(merged.find((e) => e.key === '2022-01-17#0')).toEqual({ key: '2022-01-17#0', iso: '2022-01-17', date: '2022.01.07', text: 'C' });
    expect(merged[merged.length - 1]).toEqual({ key: '2019-05-05#0', iso: '2019-05-05', date: '2019.05.05', text: 'only here' });
    expect(merged).toHaveLength(4);
  });
  it('en and ja show every entry of the full list once', () => {
    const fullList = parseTimeline(md('zh-tw'));
    const en = mergeTimeline(fullList, parseTimeline(md('en')), SAME_ENTRY.en);
    // 45 of the full list, and one entry only en has (2020.07.11).
    expect(en).toHaveLength(46);
    expect(en.filter((e) => e.lang).length).toBe(45 - 36);
    expect(en.find((e) => e.key === '2026-01-17#0')!.date).toBe('2026.01.07');
    const ja = mergeTimeline(fullList, parseTimeline(md('ja')), SAME_ENTRY.ja);
    expect(ja).toHaveLength(45);
    expect(ja.filter((e) => e.lang).length).toBe(45 - 31);
    for (const list of [en, ja]) expect(new Set(list.map((e) => e.key)).size).toBe(list.length);
  });
});

describe('timelineYears', () => {
  it('newest year first, newest entry first, same day in the source order', () => {
    const years = timelineYears([{ iso: '2019-03-01', t: 'a' }, { iso: '2020-01-01', t: 'b' }, { iso: '2020-05-01', t: 'c' }, { iso: '2020-05-01', t: 'd' }]);
    expect(years.map((y) => y.year)).toEqual([2020, 2019]);
    expect(years[0].entries.map((e) => e.t)).toEqual(['c', 'd', 'b']);
  });
  it('the full list runs from 2026 back to 2018', () => {
    expect(timelineYears(parseTimeline(md('zh-tw'))).map((y) => y.year)).toEqual([2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018]);
  });
});

describe('the event page of an entry', () => {
  const full = parseTimeline(md('zh-tw'));
  it('is the event of the same date, or the one the table names', () => {
    expect(eventIdFor('2018-12-10#0', eventIds)).toBe('20181210');
    expect(eventIdFor('2020-02-10#0', eventIds)).toBeUndefined();
    expect(eventIdFor('2025-10-18#0', eventIds)).toBe('20251018-2');
    expect(eventIdFor('2025-10-18#1', eventIds)).toBe('20251018');
  });
  it('42 of the 45 entries have an event page, each event at most once, and every id exists', () => {
    const ids = full.map((e) => eventIdFor(e.key, eventIds)).filter(Boolean) as string[];
    expect(ids).toHaveLength(42);
    expect(new Set(ids).size).toBe(42);
    for (const id of ids) expect(eventIds.has(id), id).toBe(true);
    for (const key of Object.keys(ENTRY_EVENT)) expect(full.some((e) => e.key === key), key).toBe(true);
  });
  // A second entry of a day never takes the day's event by default.
  it('the entries the table names describe the event they are tied to', () => {
    const text = (key: string) => full.find((e) => e.key === key)!.text;
    expect(text('2025-10-18#0')).toContain('查理柯克');
    expect(eventTitle('20251018-2')).toContain('查理柯克');
    expect(text('2021-06-13#0')).toContain('40萬片口罩');
    expect(eventTitle('20210625')).toContain('40萬片口罩');
    expect(text('2021-06-25#0')).toContain('產經新聞');
    expect(eventTitle('20210613')).toContain('產經新聞');
    expect(text('2026-04-11#1')).toContain('民防聯合演訓');
    expect(eventTitle('20260411-2')).toContain('民防聯合演訓');
  });
  it('the organisation entries exist: the founding and two chairmen', () => {
    for (const key of Object.keys(ORGANISATION_ENTRIES)) expect(full.some((e) => e.key === key), key).toBe(true);
    expect(full.find((e) => e.key === '2018-12-10#0')!.text).toContain('創立');
    expect(full.filter((e) => ORGANISATION_ENTRIES[e.key] === 'chair').every((e) => e.text.includes('理事長'))).toBe(true);
  });
});

describe('dayOfYear', () => {
  it('drops the year and pads month and day', () => {
    expect(dayOfYear('2018.12.10')).toBe('12.10');
    expect(dayOfYear('2019.02.27~03.02')).toBe('02.27~03.02');
    expect(dayOfYear('2020.2.10')).toBe('02.10');
    expect(dayOfYear('2025.4.26~27')).toBe('04.26~27');
  });
});

describe('one year of the timeline: the lead entry and the fold', () => {
  const e = (key: string, extra: Record<string, unknown> = {}) => ({ key, ...extra });
  const year = [e('a'), e('b', { picture: 1 }), e('c', { org: 'chair' }), e('d', { picture: 1 }), e('e'), e('f')];
  it('the lead is the newest entry with a photograph that is not about the organisation itself', () => {
    expect(yearParts(year, true).lead?.key).toBe('b');
    expect(yearParts([e('x', { org: 'founding', picture: 1 }), e('y', { picture: 1 })], true).lead?.key).toBe('y');
    expect(yearParts([e('x')], true).lead).toBeUndefined();
    // A year with nothing else: the entry about the organisation leads.
    expect(yearParts([e('x', { org: 'founding', picture: 1 })], true).lead?.key).toBe('x');
  });
  it('an open year shows every entry in its order', () => {
    const p = yearParts(year, true);
    expect(p.shown.map((x) => x.key)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(p.folded).toEqual([]);
  });
  it('a folded year shows the lead and the entries about the organisation; the rest waits, in its order', () => {
    const p = yearParts(year, false);
    expect(p.shown.map((x) => x.key)).toEqual(['b', 'c']);
    expect(p.folded.map((x) => x.key)).toEqual(['a', 'd', 'e', 'f']);
  });
  it('no entry is lost or shown twice', () => {
    for (const open of [true, false]) {
      const p = yearParts(year, open);
      expect([...p.shown, ...p.folded].map((x) => x.key).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    }
  });
  it('a year with fewer than three entries to fold is shown whole', () => {
    const p = yearParts([e('a', { picture: 1 }), e('b'), e('c')], false);
    expect(p.shown.map((x) => x.key)).toEqual(['a', 'b', 'c']);
    expect(p.folded).toEqual([]);
  });
  it('the two newest years are open', () => {
    expect(OPEN_YEARS).toBe(2);
    expect(MORE_LABEL['zh-tw'](7)).toBe('其餘 7 則');
    expect(MORE_LABEL.en(1)).toBe('1 more entry');
    expect(MORE_LABEL.en(7)).toBe('7 more entries');
  });
});

describe('the picture of a timeline entry', () => {
  const pic = (file: string, width = 1600, height = 900) => ({ file, width, height });
  it('a photograph is a landscape picture that is not a poster, a logo or a listed still', () => {
    expect(isPhotograph(pic('a.jpg'))).toBe(true);
    expect(isPhotograph(pic('a.jpg', 1600, 1200))).toBe(true);
    expect(isPhotograph(pic('a.jpg', 1161, 1600))).toBe(false);
    expect(isPhotograph(pic('a.jpg', 709, 677))).toBe(false);
    expect(isPhotograph(pic('20221225POSTER.png'))).toBe(false);
    expect(isPhotograph(pic('G&GLOGO.jpg'))).toBe(false);
    for (const file of NOT_PHOTOGRAPHS) expect(isPhotograph(pic(file))).toBe(false);
  });
  it('takes the first photograph of the event, the cover first', () => {
    expect(pickPicture([pic('poster.png', 858, 1210), pic('b.jpg'), pic('c.jpg')], new Set())).toEqual({ file: 'b.jpg', whole: false, cover: false });
    expect(pickPicture([pic('a.jpg'), pic('b.jpg')], new Set())).toEqual({ file: 'a.jpg', whole: false, cover: true });
  });
  it('never repeats a picture that is already on the page', () => {
    expect(pickPicture([pic('a.jpg'), pic('b.jpg')], new Set(['a.jpg']))).toEqual({ file: 'b.jpg', whole: false, cover: false });
    expect(pickPicture([pic('a.jpg')], new Set(['a.jpg']))).toBeUndefined();
  });
  it('with no photograph, the cover is shown whole, not cut', () => {
    expect(pickPicture([pic('tall.jpg', 808, 1600)], new Set())).toEqual({ file: 'tall.jpg', whole: true, cover: true });
  });
  it('a picture shown whole does not lead a year', () => {
    const e = (key: string, extra: Record<string, unknown> = {}) => ({ key, ...extra });
    expect(yearParts([e('a', { picture: 1, whole: true }), e('b', { picture: 1 })], true).lead?.key).toBe('b');
    expect(yearParts([e('a', { picture: 1, whole: true })], true).lead).toBeUndefined();
    // Only the event's own cover leads.
    expect(yearParts([e('a', { picture: 1, cover: false }), e('b', { picture: 1, cover: true })], true).lead?.key).toBe('b');
  });
});
