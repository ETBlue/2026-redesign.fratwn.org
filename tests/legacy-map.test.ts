import { describe, it, expect } from 'vitest';
import { LEGACY_PATHS, anchorTarget } from '../src/lib/legacy-map';

describe('LEGACY_PATHS', () => {
  it('maps the Chinese section pages', () => {
    expect(LEGACY_PATHS['Domestic.html']).toEqual({ locale: 'zh-tw', path: 'domestic/' });
    expect(LEGACY_PATHS['International.html']).toEqual({ locale: 'zh-tw', path: 'international/' });
  });
  it('maps the translated section pages to their locale', () => {
    expect(LEGACY_PATHS['DomesticEN.html']).toEqual({ locale: 'en', path: 'domestic/' });
    expect(LEGACY_PATHS['DomesticJP.html']).toEqual({ locale: 'ja', path: 'domestic/' });
  });
  it('maps year archives', () => {
    expect(LEGACY_PATHS['Domestic2019.html']).toEqual({ locale: 'zh-tw', path: 'domestic/2019/' });
    expect(LEGACY_PATHS['International2024.html']).toEqual({ locale: 'zh-tw', path: 'international/2024/' });
  });
  it('maps the one translated archive', () => {
    expect(LEGACY_PATHS['International2020JP.html']).toEqual({ locale: 'ja', path: 'international/2020/' });
  });
  it('maps the standalone pages', () => {
    expect(LEGACY_PATHS['DailyNews.html']).toEqual({ locale: 'zh-tw', path: 'daily-news/' });
    expect(LEGACY_PATHS['LeftorRight.html']).toEqual({ locale: 'zh-tw', path: 'forum/' });
  });
  it('maps every home and about variant', () => {
    expect(LEGACY_PATHS['index.html']).toEqual({ locale: 'zh-tw', path: '' });
    expect(LEGACY_PATHS['indexEN.html']).toEqual({ locale: 'en', path: '' });
    expect(LEGACY_PATHS['AboutJP.html']).toEqual({ locale: 'ja', path: 'about/' });
  });
});

describe('anchorTarget', () => {
  it('maps a date anchor to its event page', () => {
    expect(anchorTarget('Domestic.html', '#20260502')).toEqual({ locale: 'zh-tw', path: 'events/20260502/' });
  });
  it('resolves an irregular legacy id through the alias map', () => {
    expect(anchorTarget('Domestic.html', '#2026041113')).toEqual({
      locale: 'zh-tw', path: 'events/20260411-2/',
    });
  });
  it('keeps the deep link whose id is exactly its start date on the unsuffixed slug', () => {
    expect(anchorTarget('International.html', '#20260411')).toEqual({
      locale: 'zh-tw', path: 'events/20260411/',
    });
  });
  it('maps #recent to the section listing, which already leads with the newest event', () => {
    expect(anchorTarget('Domestic.html', '#recent')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });
  it('falls back to the page mapping for an unknown anchor', () => {
    expect(anchorTarget('Domestic.html', '#nonsense')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });
  it('handles a missing hash', () => {
    expect(anchorTarget('Domestic.html', '')).toEqual({ locale: 'zh-tw', path: 'domestic/' });
  });
});
