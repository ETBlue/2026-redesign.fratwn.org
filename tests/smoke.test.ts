import { describe, it, expect } from 'vitest';
import { LOCALES, DEFAULT_LOCALE } from '../src/lib/locale';

describe('project constants', () => {
  it('declares exactly the three approved locales in order', () => {
    expect(LOCALES).toEqual(['zh-tw', 'ja', 'en']);
  });

  it('defaults to Traditional Chinese', () => {
    expect(DEFAULT_LOCALE).toBe('zh-tw');
  });
});
