import { describe, it, expect } from 'vitest';
import { resolveProse } from '../src/lib/translation';

const ids = new Set(['20260502/zh-tw', '20260502/en', '20260117/zh-tw', '20260117/ja']);
const translation = (id: string) => (id === '20260502/en' ? 'ai' as const : 'human' as const);

describe('resolveProse', () => {
  it('returns native prose when a human translation exists', () => {
    expect(resolveProse('20260117', 'ja', ids, translation)).toEqual({
      state: 'native', locale: 'ja', lang: 'ja', entryId: '20260117/ja',
    });
  });

  it('flags an AI translation so the notice renders', () => {
    expect(resolveProse('20260502', 'en', ids, translation)).toEqual({
      state: 'ai', locale: 'en', lang: 'en', entryId: '20260502/en',
    });
  });

  it('falls back to Chinese prose when the locale file is absent', () => {
    expect(resolveProse('20260117', 'en', ids, translation)).toEqual({
      state: 'fallback', locale: 'zh-tw', lang: 'zh-Hant', entryId: '20260117/zh-tw',
    });
  });

  it('marks Chinese itself as native, never as a fallback', () => {
    expect(resolveProse('20260502', 'zh-tw', ids, translation).state).toBe('native');
  });

  it('throws when even the Chinese source is missing, so the build fails loudly', () => {
    expect(() => resolveProse('19990101', 'en', ids, translation)).toThrow(
      /no zh-tw source/i,
    );
  });
});
