import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  HOME_HEADING,
  EVENTS_LABEL,
  SEE_ALL,
  EVENT_COUNT,
  DAY_COUNT,
  OPINION_COUNT,
  plainText,
  firstParagraph,
  firstTimelineEntry,
  newestDates,
  dateSpan,
  dayHeadline,
} from '../src/lib/home';
import { LOCALES } from '../src/lib/locale';

const page = (id: string) => readFileSync(`src/content/pages/${id}.md`, 'utf8');

describe('home page labels', () => {
  it('has every label in every locale, and none is empty', () => {
    const tables = [...Object.values(HOME_HEADING), EVENTS_LABEL, SEE_ALL];
    for (const table of tables) {
      for (const locale of LOCALES) expect(table[locale]?.trim(), locale).toBeTruthy();
    }
  });

  it('gives the three section headings different words within a locale', () => {
    for (const locale of LOCALES) {
      const words = Object.values(HOME_HEADING).map((t) => t[locale]);
      expect(new Set(words).size).toBe(words.length);
    }
  });

  it('puts the computed numbers into every count line', () => {
    for (const locale of LOCALES) {
      const events = EVENT_COUNT[locale](56, 2018, 2026);
      expect(events).toContain('56');
      expect(events).toContain('2018');
      expect(events).toContain('2026');
      expect(DAY_COUNT[locale](2087)).toContain('2,087');
      expect(OPINION_COUNT[locale](308)).toContain('308');
    }
    expect(OPINION_COUNT.en(1)).toBe('1 piece');
  });
});

describe('plainText', () => {
  it('keeps the words and drops bold, italics, links and images', () => {
    expect(plainText('a **bold** _it_ [link](https://x) ![pic](y.jpg) end')).toBe(
      'a bold it link end',
    );
  });

  it('joins a paragraph that wraps over two lines', () => {
    expect(plainText('one\ntwo')).toBe('one two');
  });
});

describe('firstParagraph', () => {
  it('skips headings, lists, quotes and images', () => {
    const body = '## Head\n\n- item\n\n> quote\n\n![a](b.jpg)\n\nThe **real** one.\n\nSecond.';
    expect(firstParagraph(body)).toBe('The real one.');
  });

  it('is undefined for a page with no paragraph', () => {
    expect(firstParagraph(undefined)).toBeUndefined();
    expect(firstParagraph('')).toBeUndefined();
    expect(firstParagraph('## Only a heading\n\n- and a list')).toBeUndefined();
  });

  it('finds the 十分鐘知天下 tagline in the real page', () => {
    const body = page('daily-news/zh-tw').replace(/^---[\s\S]*?---\n/, '');
    expect(firstParagraph(body)).toBe('十分鐘知天下，每天十分鐘，洞悉國際脈動。');
  });

  it('finds the quiz introduction in the real page, not a heading', () => {
    const body = page('left-or-right/zh-tw').replace(/^---[\s\S]*?---\n/, '');
    const text = firstParagraph(body)!;
    expect(text.startsWith('台灣長年來政治只分藍綠')).toBe(true);
    expect(text).not.toContain('#');
  });
});

describe('firstTimelineEntry', () => {
  it('splits the date from the text', () => {
    expect(firstTimelineEntry('- **2018.12.10** 福和會宣布創立記者會\n- **2019** x')).toEqual({
      date: '2018.12.10',
      text: '福和會宣布創立記者會',
    });
  });

  it('is undefined when there is no timeline', () => {
    expect(firstTimelineEntry(undefined)).toBeUndefined();
    expect(firstTimelineEntry('Just text.')).toBeUndefined();
  });

  it('finds the founding line in all three real 關於本會 pages', () => {
    for (const locale of LOCALES) {
      const entry = firstTimelineEntry(page(`about/${locale}`));
      expect(entry?.date, locale).toBe('2018.12.10');
      expect(entry?.text.length, locale).toBeGreaterThan(0);
    }
  });
});

describe('newestDates', () => {
  it('returns the n newest, newest first, whatever the input order', () => {
    expect(newestDates(['2024-01-02', '2026-08-10', '2025-12-31', '2026-08-09'], 2)).toEqual([
      '2026-08-10',
      '2026-08-09',
    ]);
  });

  it('does not change the input', () => {
    const input = ['2024-01-01', '2025-01-01'];
    newestDates(input, 1);
    expect(input).toEqual(['2024-01-01', '2025-01-01']);
  });

  it('returns all of them when there are fewer than n', () => {
    expect(newestDates(['2024-01-01'], 4)).toEqual(['2024-01-01']);
  });
});

describe('dateSpan', () => {
  it('counts the dates and finds the first and last year', () => {
    expect(dateSpan(['2020-05-01', '2018-12-10', '2026-05-02'])).toEqual({
      count: 3,
      from: 2018,
      to: 2026,
    });
  });

  it('is undefined for no dates', () => {
    expect(dateSpan([])).toBeUndefined();
  });
});

describe('dayHeadline', () => {
  it('prefers the first 焦點 item', () => {
    expect(dayHeadline([{ text: 'a' }, { text: 'b', focus: true }, { text: 'c', focus: true }])).toBe('b');
  });

  it('falls back to the first item, and to nothing for no items', () => {
    expect(dayHeadline([{ text: 'a' }, { text: 'b' }])).toBe('a');
    expect(dayHeadline([])).toBeUndefined();
  });
});

// Skipped when dist/ does not exist, like the other dist/ checks.
const distDir = fileURLToPath(new URL('../dist/', import.meta.url));
describe.skipIf(!existsSync(distDir))('dist/ home pages', () => {
  it('show every section, with the labels for their own locale', () => {
    for (const locale of LOCALES) {
      const html = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
      for (const t of Object.values(HOME_HEADING)) {
        expect(html, `${locale} heading`).toContain(t[locale]);
      }
      expect(html).toContain('class="home-intro"');
      expect(html.match(/class="home-work-item"/g) ?? [], `${locale} work items`).toHaveLength(4);
      expect(html.match(/class="home-day"/g) ?? [], `${locale} days`).toHaveLength(4);
      expect(html.match(/class="opinion"/g) ?? [], `${locale} opinions`).toHaveLength(4);
      // One hero and three cards.
      expect(html.match(/class="hero"/g) ?? [], `${locale} hero`).toHaveLength(1);
    }
  });

  it('marks the TW Mandarin fallback text with lang on en and ja, and not on zh-tw', () => {
    const zh = readFileSync(`${distDir}zh-tw/index.html`, 'utf8');
    expect(zh).not.toMatch(/class="home-work-text" lang=/);
    for (const locale of ['en', 'ja']) {
      const html = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
      expect(html, locale).toMatch(/class="home-work-text" lang="zh-Hant"/);
      expect(html, locale).toMatch(/class="home-day-text" lang="zh-Hant"/);
    }
  });
});

import { paragraphWith, firstSentence, GUEST_FACT } from '../src/lib/home';

describe('paragraphWith', () => {
  it('finds the first plain paragraph with the word, without Markdown', () => {
    const body = '# T\n\n- 民主 in a list\n\n第一段。\n\n強化對**民主自由**與國家的認同。\n\n民主 again.';
    expect(paragraphWith(body, '民主')).toBe('強化對民主自由與國家的認同。');
  });
  it('gives undefined when nothing matches', () => {
    expect(paragraphWith('abc', '民主')).toBeUndefined();
    expect(paragraphWith(undefined, '民主')).toBeUndefined();
  });
  it('finds the real sentence on the 保守價值 page', async () => {
    const { readFileSync } = await import('node:fs');
    const body = readFileSync('src/content/pages/conservative-values/zh-tw.md', 'utf8');
    expect(paragraphWith(body, '民主自由')).toContain('強化對民主自由與國家的認同');
  });
});

describe('firstSentence', () => {
  it('stops at the first question mark that ends a sentence', () => {
    expect(firstSentence('什麼是左，什麼是右？我是左，還是右？')).toBe('什麼是左，什麼是右？');
  });
  it('does not stop inside a quotation', () => {
    expect(firstSentence('他說「好嗎？」然後走了。')).toBe('他說「好嗎？」然後走了。');
  });
  it('returns the whole text when there is no end mark', () => {
    expect(firstSentence('no end')).toBe('no end');
  });
});

describe('GUEST_FACT', () => {
  it('lists the places, with no number', () => {
    expect(GUEST_FACT['zh-tw'](['美國', '日本', '台灣'])).toBe('座上賓來自美國、日本與台灣');
    expect(GUEST_FACT.ja(['アメリカ', '日本'])).toBe('アメリカ、日本からの来賓');
    expect(GUEST_FACT.en(['Japan', 'Taiwan'])).toBe('Our guests come from Japan and Taiwan');
    expect(GUEST_FACT.en(['United States', 'Philippines', 'Japan'])).toBe('Our guests come from the United States, the Philippines and Japan');
  });
});

import { heroValuePoints } from '../src/lib/home';
import { VALUE_POINTS } from '../src/lib/value-points';

describe('heroValuePoints', () => {
  it('quotes the six points in the locale that has them', () => {
    expect(heroValuePoints('zh-tw')).toEqual({ points: VALUE_POINTS['zh-tw'] });
    expect(heroValuePoints('ja')).toEqual({ points: VALUE_POINTS.ja });
    expect(heroValuePoints('zh-tw').points).toHaveLength(6);
  });
  it('quotes the TW Mandarin original in English, marked with lang', () => {
    expect(heroValuePoints('en')).toEqual({ points: VALUE_POINTS['zh-tw'], lang: 'zh-Hant' });
  });
});

describe.skipIf(!existsSync(distDir))('dist/ home hero quote', () => {
  const hero = (locale: string) => {
    const html = readFileSync(`${distDir}${locale}/index.html`, 'utf8');
    return html.slice(html.indexOf('class="home-intro"'), html.indexOf('class="home-work"'));
  };
  it('quotes the value points, not the paragraph on conservative parties', () => {
    for (const locale of ['zh-tw', 'ja']) expect(hero(locale), locale).toContain('class="home-points"');
    for (const locale of LOCALES) expect(hero(locale), locale).not.toContain('保守政黨');
    expect(hero('zh-tw')).toContain('<strong>穩健</strong>');
    expect(hero('ja')).toContain('穏健な姿勢で、現実的に課題を解決する。');
  });
  it('en has no wording of its own, so its hero shows no points and no TW Mandarin block', () => {
    expect(hero('en')).not.toContain('class="home-points"');
    expect(hero('en')).not.toContain('blockquote');
    expect(hero('en')).not.toContain('穩健');
    for (const locale of LOCALES) expect(hero(locale), locale).not.toContain('home-quote-original');
  });
});
