import { describe, it, expect } from 'vitest';
import { splitTail, splitSeriesMark } from '../src/lib/text-tail';

describe('splitTail', () => {
  it('keeps the last two characters apart', () => {
    expect(splitTail('才看見誰在拖垮國會')).toEqual({ head: '才看見誰在拖垮', tail: '國會' });
  });
  it('gives everything to the tail when the text is short', () => {
    expect(splitTail('國')).toEqual({ head: '', tail: '國' });
  });
  it('never cuts a character in half', () => {
    expect(splitTail('ab𠀋')).toEqual({ head: 'a', tail: 'b𠀋' });
  });
  it('loses no text', () => {
    const t = '【福和觀點】體育協會不改革？';
    const { head, tail } = splitTail(t, 3);
    expect(head + tail).toBe(t);
  });
});

describe('splitSeriesMark', () => {
  it('takes 【福和觀點】 off the front', () => {
    expect(splitSeriesMark('【福和觀點】 體育協會不改革')).toEqual({ mark: '【福和觀點】', rest: '體育協會不改革' });
  });
  it('leaves a title with no mark alone', () => {
    expect(splitSeriesMark('Taiwan is not China')).toEqual({ mark: '', rest: 'Taiwan is not China' });
  });
  it('leaves a title that is only a mark alone', () => {
    expect(splitSeriesMark('【福和觀點】')).toEqual({ mark: '', rest: '【福和觀點】' });
  });
});
