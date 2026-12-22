import { describe, it, expect } from 'vitest';
import { seatAngles, personAnchor } from '../src/lib/round-table';

describe('seatAngles', () => {
  it('puts the first seat at twelve o’clock', () => {
    expect(seatAngles(22)[0]).toBe(-90);
  });

  it('spaces the seats evenly, clockwise', () => {
    const a = seatAngles(4);
    expect(a).toEqual([-90, 0, 90, 180]);
  });

  it('gives one angle per seat and never repeats the first', () => {
    const a = seatAngles(22);
    expect(a).toHaveLength(22);
    expect(a[21]).toBeLessThan(270);
    expect(new Set(a).size).toBe(22);
  });

  it('handles an empty table, and refuses a bad count', () => {
    expect(seatAngles(0)).toEqual([]);
    expect(() => seatAngles(2.5)).toThrow();
  });
});

describe('personAnchor', () => {
  it('builds the roster card id', () => {
    expect(personAnchor('07')).toBe('person-07');
  });
});

import { nameLang } from '../src/lib/round-table';

describe('nameLang', () => {
  it('marks a Han-only name as TW Mandarin on ja and en pages', () => {
    expect(nameLang('李啟誠', 'ja')).toBe('zh-Hant');
    expect(nameLang('何美鄉', 'en')).toBe('zh-Hant');
    expect(nameLang('楊黃美幸', 'ja')).toBe('zh-Hant');
  });
  it('needs nothing on a zh-tw page, which is zh-Hant already', () => {
    expect(nameLang('李啟誠', 'zh-tw')).toBeUndefined();
  });
  it('leaves Latin and kana names alone', () => {
    expect(nameLang('Brain Wu', 'en')).toBeUndefined();
    expect(nameLang('ジャクブ', 'ja')).toBeUndefined();
  });
});
