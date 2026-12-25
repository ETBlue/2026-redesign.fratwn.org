import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import yaml from 'js-yaml';
import {
  HOME_ONLY, parseHomeCards, insertByDate,
  classify,
  dateFromThumb,
  dropRepeatedLinks,
  isSectionNavCard,
  parseOpinions,
  squash,
  tighten,
  toYaml,
  DAILY_NEWS_PATH,
  SOURCES,
} from '../scripts/extract-opinions.mjs';
import { opinionSchema, opinionListSchema } from '../src/content/schema';
// The script is plain Node and cannot import the TypeScript module, so it holds
// its own copy of the path. This is what stops the two drifting.
import { DAILY_NEWS_PATH as LIB_DAILY_NEWS_PATH } from '../src/lib/daily-news';

interface Opinion {
  title: string;
  kind: string;
  href?: string;
  image?: string;
  date?: string;
}

const legacy = (file: string) => readFileSync(file, 'utf8');
const written = (locale: string) =>
  yaml.load(readFileSync(`src/content/opinions/${locale}.yaml`, 'utf8')) as { items: Opinion[] };

describe('parseOpinions — the card selector', () => {
  // This is the regression that matters most. `p.colp` is the only thing that
  // separates an opinion card from the nav links in the same document; if the
  // selector ever stops matching, the page silently empties instead of failing.
  it.each(SOURCES)('finds exactly $expected cards in $file', ({ file, expected }) => {
    expect(parseOpinions(legacy(file))).toHaveLength(expected);
  });

  /**
   * The YAML holds what the legacy page holds, minus the cards that are not
   * opinions and the cards that repeat an earlier link. Today that is one
   * navigation card in zh-tw and one repeated card in en, so `written` is
   * 328 / 59 / 56 against the legacy 329 / 59 / 57. The ja and en lists
   * also hold two pieces each that the old site shows on a home page only.
   */
  it.each(SOURCES)('$locale.yaml holds $written of the $expected cards in $file', (source) => {
    const { locale, file, expected, written: count } = source as {
      locale: string; file: string; expected: number; written: number;
    };
    const cards = parseOpinions(legacy(file));
    expect(cards).toHaveLength(expected);
    const internal = cards.filter((o: { kind: string }) => o.kind === 'internal').length;
    const repeats = dropRepeatedLinks(cards).dropped.length;
    expect(internal + repeats).toBe(expected - count);
    const home = HOME_ONLY.filter((s: { locale: string }) => s.locale === locale)
      .reduce((n: number, s: { hrefs: string[] }) => n + s.hrefs.length, 0);
    expect(written(locale).items).toHaveLength(count + home);
  });

  it('gives every card a non-empty title', () => {
    for (const { file } of SOURCES) {
      for (const o of parseOpinions(legacy(file))) expect(o.title.length).toBeGreaterThan(0);
    }
  });

  it('reads the title of a card that has no thumbnail at all', () => {
    // 173 of the 309 Chinese cards are text-only. An earlier shape of this
    // parser assumed <img> was always present inside p.colp.
    const zh = parseOpinions(legacy('legacy/Conserve.html'));
    const textOnly = zh.filter((o) => !o.image);
    expect(textOnly.length).toBe(173);
    for (const o of textOnly) expect(o.title).not.toBe('');
  });
});

describe('whitespace normalisation', () => {
  it('collapses the literal tabs inside a title to single spaces', () => {
    expect(squash('【福和觀點】\t患難見真情\t')).toBe('【福和觀點】 患難見真情');
  });

  it('strips whitespace from the middle of a padded attribute', () => {
    // The legacy markup really does contain src="images/\tFraPoint\t.jpg".
    expect(tighten('images/\tFraPoint\t.jpg')).toBe('images/FraPoint.jpg');
  });

  it('every thumbnail written, padded or not, resolves to a file in src/images/', () => {
    for (const { locale } of SOURCES) {
      for (const o of written(locale).items) {
        if (!o.image) continue;
        expect(existsSync(`src/images/${o.image}`), `${locale}: ${o.image}`).toBe(true);
      }
    }
  });

  it('resolves the padded thumbnails specifically', () => {
    const padded = ['FraPoint.jpg', 'ITN20240227.jpg', 'LeeAbe.jpg'];
    for (const f of padded) expect(existsSync(`src/images/${f}`), f).toBe(true);
  });
});

describe('classify', () => {
  it('treats an http(s) href as external and strips its padding', () => {
    expect(classify('\thttps://talk.ltn.com.tw/article/paper/1629916\t')).toEqual({
      kind: 'external',
      href: 'https://talk.ltn.com.tw/article/paper/1629916',
    });
  });

  it('reduces a legacy PDF to the filename this repository serves it under', () => {
    // It used to be rewritten to `https://www.fratwn.org/images/OpenLetterCH.pdf`.
    // Decision 18 shuts that origin down at launch, so the file is copied into
    // src/assets/publications/ and the card holds the key, not a URL.
    expect(classify('images/OpenLetterCH.pdf')).toEqual({
      kind: 'pdf',
      href: 'OpenLetterCH.pdf',
    });
  });

  it('reduces a 2020news statement page to the article id it was migrated to', () => {
    expect(classify('2020news/Z20210309.html')).toEqual({
      kind: 'local',
      href: '20210309',
    });
  });

  it('never returns a www.fratwn.org URL for any legacy href', () => {
    const hrefs = [
      'images/OpenLetterCH.pdf',
      '2020news/Z20210309.html',
      'DailyNews.html',
      'https://talk.ltn.com.tw/article/paper/1629916',
    ].map((h) => classify(h).href ?? '');
    for (const href of hrefs) expect(href).not.toContain('fratwn.org');
  });

  it('maps the DailyNews promo card to the site-relative daily-news path', () => {
    // classify() still recognises it. It is isSectionNavCard() that decides the
    // card is navigation and keeps it out of the written list.
    //
    // The path nests under 保守價值 since decision 31, and it is checked against
    // src/lib/daily-news.ts rather than written again, so a second card of this
    // kind could not be written with an address the site does not serve.
    expect(classify('DailyNews.html'))
      .toEqual({ kind: 'internal', href: 'conservative-values/daily-news/' });
    expect(DAILY_NEWS_PATH).toBe(LIB_DAILY_NEWS_PATH);
  });

  it('reports an href that is actually an article title as broken, with no url', () => {
    const bad = '自由廣場》美日澳緊密結合菲律賓，確保台灣安全 - 自由評論網 (ltn.com.tw)';
    expect(classify(bad)).toEqual({ kind: 'broken' });
  });
});

/**
 * The 十分鐘知天下 card. It opened the zh-tw list and it was never an opinion:
 * it links another page of this site. Owner decision 30 took it out of the
 * list, because 十分鐘知天下 is a tab of the 保守價值 strip and the section links
 * it from every one of its pages.
 *
 * The drop is recorded, not hidden: scripts/build-coverage-inventory.mjs still
 * reads 309 cards off the legacy page, and KNOWN_LOSSES there holds this one id
 * with the reason. tests/coverage.test.ts pins both.
 */
describe('the 十分鐘知天下 navigation card', () => {
  it('is still the first card on the legacy page', () => {
    const [first] = parseOpinions(legacy('legacy/Conserve.html'));
    expect(first.title).toBe('福和會「十分鐘知天下」每日國際新聞集錦');
    expect(first.kind).toBe('internal');
    expect(first.href).toBe(DAILY_NEWS_PATH);
  });

  it('is recognised as navigation, and an ordinary card is not', () => {
    expect(isSectionNavCard({ kind: 'internal', href: DAILY_NEWS_PATH })).toBe(true);
    expect(isSectionNavCard({ kind: 'external', href: 'https://example.com' })).toBe(false);
    // Not every internal link is this one. A future card pointing somewhere
    // else inside the site would stay in the list.
    expect(isSectionNavCard({ kind: 'internal', href: 'about/' })).toBe(false);
  });

  it('is in no written list, in any locale', () => {
    for (const { locale } of SOURCES) {
      const titles = written(locale).items.map((o) => o.title);
      expect(titles, locale).not.toContain('福和會「十分鐘知天下」每日國際新聞集錦');
      expect(written(locale).items.filter((o) => o.kind === 'internal'), locale).toHaveLength(0);
    }
  });
});

describe('the broken-href card', () => {
  const brokenOf = (locale: string) => written(locale).items.filter((o) => o.kind === 'broken');

  it('is the only one, and only in zh-tw', () => {
    expect(brokenOf('zh-tw')).toHaveLength(1);
    expect(brokenOf('en')).toHaveLength(0);
    expect(brokenOf('ja')).toHaveLength(0);
  });

  it('keeps its title but carries no href, so nothing can render it as a link', () => {
    const [card] = brokenOf('zh-tw');
    expect(card.title).toContain('美日澳緊密結合菲律賓');
    expect(card.href).toBeUndefined();
  });

  it('is rejected by the schema if an href is put back without changing the kind', () => {
    const [card] = brokenOf('zh-tw');
    expect(() => opinionSchema.parse({ ...card, href: 'https://example.com' })).toThrow();
  });
});

describe('dateFromThumb', () => {
  it('reads a plain YYYYMMDD filename', () => {
    expect(dateFromThumb('20260804.jpg')).toBe('2026-08-04');
  });

  it('reads a date embedded after a prefix', () => {
    expect(dateFromThumb('ITN20240227.jpg')).toBe('2024-02-27');
  });

  it('reads a date followed by a suffix', () => {
    expect(dateFromThumb('20190317_0.jpg')).toBe('2019-03-17');
  });

  it('returns null for an undated thumbnail rather than inventing a date', () => {
    expect(dateFromThumb('FraPoint.jpg')).toBeNull();
    expect(dateFromThumb(null)).toBeNull();
  });

  it('refuses the nine-digit typo 202000529 instead of guessing which zero is spare', () => {
    // A naive "first eight digits" reader yields month 00, day 52.
    expect(dateFromThumb('202000529_1.jpg')).toBeNull();
  });

  it('rejects a run of digits that is not a real calendar date', () => {
    expect(dateFromThumb('20210230.jpg')).toBeNull();
    expect(dateFromThumb('19000101.jpg')).toBeNull();
  });
});

describe('the written YAML', () => {
  it('parses under the collection schema in every locale', () => {
    for (const { locale } of SOURCES) {
      expect(() => opinionListSchema.parse(written(locale))).not.toThrow();
    }
  });

  it('quotes every date, so none of them becomes a native Date', () => {
    for (const { locale } of SOURCES) {
      const text = readFileSync(`src/content/opinions/${locale}.yaml`, 'utf8');
      for (const line of text.split('\n')) {
        if (line.trimStart().startsWith('date:')) {
          expect(line, `${locale}: ${line}`).toMatch(/^\s*date: "\d{4}-\d{2}-\d{2}"$/);
        }
      }
    }
  });

  it('gives every date as a string once parsed, never a Date', () => {
    for (const { locale } of SOURCES) {
      for (const o of written(locale).items) {
        if (o.date === undefined) continue;
        expect(typeof o.date, `${locale}: ${String(o.date)}`).toBe('string');
        expect(o.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it('rejects a Date object at the schema, which is what keeps unquoted YAML out', () => {
    expect(() =>
      opinionSchema.parse({ title: 'x', kind: 'external', href: 'https://a.b', date: new Date() }),
    ).toThrow();
  });

  it('has the dated share the legacy pages actually support', () => {
    const dated = (l: string) => written(l).items.filter((o) => o.date).length;
    expect(dated('zh-tw')).toBe(148);
    expect(dated('en')).toBe(28);
    expect(dated('ja')).toBe(29);
  });

  it('classifies every non-http legacy href, leaving none unaccounted for', () => {
    const kinds = (l: string) =>
      written(l).items.reduce<Record<string, number>>(
        (acc, o) => ({ ...acc, [o.kind]: (acc[o.kind] ?? 0) + 1 }),
        {},
      );
    // No `internal` any more: the one card of that kind pointed at
    // DailyNews.html, and decision 30 dropped it — see the test below.
    expect(kinds('zh-tw')).toEqual({ external: 312, pdf: 7, local: 8, broken: 1 });
    // 55, not 56: the old English page has one external card twice, and the
    // extractor writes it once. See dropRepeatedLinks().
    expect(kinds('en')).toEqual({ external: 57, pdf: 1 });
    expect(kinds('ja')).toEqual({ external: 57, pdf: 4 });
  });

  it('preserves the legacy reverse-chronological order rather than re-sorting', () => {
    // Legacy order is not perfectly sorted — six of the 127 dated adjacencies
    // in zh-tw run the wrong way. Source order is the sort key precisely
    // because 59% of the cards have no date to sort by.
    const dates = written('zh-tw').items.flatMap((o) => (o.date ? [o.date] : []));
    const inversions = dates.filter((d, i) => i > 0 && d > dates[i - 1]).length;
    expect(inversions).toBe(6);
    expect(dates[0]).toBe('2026-12-22');
  });
});

describe('toYaml', () => {
  it('quotes a title containing a YAML-significant character', () => {
    // One real title contains a stray ">" from the legacy source.
    const out = toYaml('zh-tw', 'legacy/Conserve.html', [
      { title: '得>民心', kind: 'external', href: 'https://a.b', image: null, date: null },
    ]);
    expect(out).toContain('- title: "得>民心"');
  });

  it('omits href entirely for a broken card', () => {
    const out = toYaml('zh-tw', 'legacy/Conserve.html', [
      { title: 'x', kind: 'broken', href: null, image: null, date: null },
    ]);
    expect(out).not.toContain('href:');
  });
});

// The pieces the old site shows on a home page only.
describe('home-only pieces', () => {
  const home = `
<a href="https://a.example/new"><img src="images/20260901.jpg"/><p>New piece</p></a>
<a href="https://a.example/old"><img src="images/20260224.jpg"/><p>Old piece</p></a>
<a href="https://a.example/new"><img src="images/20260901.jpg"/><p>A stale title</p></a>
`;

  it('reads the first card with the link, so a stale second copy is not used', () => {
    expect(parseHomeCards(home, ['https://a.example/new'])).toEqual([
      { title: 'New piece', kind: 'external', href: 'https://a.example/new', image: '20260901.jpg', date: '2026-09-01' },
    ]);
  });

  it('throws when the home page no longer holds the link', () => {
    expect(() => parseHomeCards(home, ['https://a.example/gone'])).toThrow(/no home page card/);
  });

  it('puts a card at its place by date and never adds a link twice', () => {
    const list = [
      { title: 'a', kind: 'external', href: 'https://a.example/a', date: '2026-10-01' },
      { title: 'b', kind: 'external', href: 'https://a.example/b', date: '2026-02-24' },
      { title: 'c', kind: 'external', href: 'https://a.example/c' },
    ];
    const extra = { title: 'x', kind: 'external', href: 'https://a.example/x', date: '2026-09-01' };
    expect(insertByDate(list, [extra]).map((o) => o.title)).toEqual(['a', 'x', 'b', 'c']);
    expect(insertByDate(list, [{ ...extra, href: 'https://a.example/b' }])).toHaveLength(3);
  });

  it('en.yaml and ja.yaml open with the two pieces, newest first', () => {
    for (const { locale, hrefs } of HOME_ONLY as Array<{ locale: string; hrefs: string[] }>) {
      const top = written(locale).items.slice(0, 2);
      expect(top.map((o) => o.href), locale).toEqual(hrefs);
      expect(top.map((o) => o.date), locale).toEqual(['2026-09-01', '2026-03-24']);
    }
    expect(written('en').items[0].title).toBe('Chiang Wan-an’s absurd moves');
    expect(written('ja').items[0].title).toBe('蔣万安氏の不可解な対応(英語)');
  });
});
