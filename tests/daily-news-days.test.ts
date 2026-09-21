import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import yaml from 'js-yaml';
import {
  parseDay,
  toYaml,
  readFocus,
  readItems,
  focusBlock,
  matchFocus,
  itemKeys,
  blockKeys,
  countryName,
  sourceHref,
  isBanner,
  dateOf,
  key,
  tight,
  squash,
  stripGlobes,
  OUT_DIR,
  LEGACY_DIR,
  EXPECTED_TOTAL,
  EXPECTED_BY_YEAR,
  MISSING,
} from '../scripts/extract-daily-news-days.mjs';
import { dailyNewsDaySchema, dailyNewsItemSchema } from '../src/content/schema';

interface Item {
  region?: string;
  text: string;
  href?: string;
  focus?: boolean;
}
interface Day {
  date: string;
  items: Item[];
}

/**
 * Five real pages, one per shape the archive goes through. Nothing here is
 * invented: a fixture written by hand would agree with whatever this parser
 * happens to do, which is the one thing a test of a parser must not do.
 */
const SAMPLES = [
  { date: '2020-12-31', stamp: '20201231', items: 25, focus: 5, href: 0, entries: 4, unmatched: 0 },
  { date: '2021-02-13', stamp: '20210213', items: 68, focus: 4, href: 0, entries: 4, unmatched: 2 },
  { date: '2021-12-15', stamp: '20211215', items: 43, focus: 4, href: 43, entries: 4, unmatched: 0 },
  { date: '2022-06-01', stamp: '20220601', items: 42, focus: 4, href: 42, entries: 4, unmatched: 0 },
  { date: '2024-08-15', stamp: '20240815', items: 38, focus: 4, href: 38, entries: 4, unmatched: 0 },
  { date: '2026-08-10', stamp: '20260810', items: 15, focus: 4, href: 15, entries: 4, unmatched: 0 },
];

const legacyHtml = (stamp: string) =>
  readFileSync(`${LEGACY_DIR}/${stamp.slice(0, 4)}/${stamp}.html`, 'utf8');

const parsed = (stamp: string, date: string) => parseDay(legacyHtml(stamp), date);

const writtenPath = (stamp: string) => `${OUT_DIR}/${stamp.slice(0, 4)}/${stamp}.yaml`;
const written = (stamp: string) => yaml.load(readFileSync(writtenPath(stamp), 'utf8')) as Day;

describe('parseDay — the five page shapes, on real pages', () => {
  it.each(SAMPLES)('$date parses to $items items', ({ stamp, date, items }) => {
    expect(parsed(stamp, date).items).toHaveLength(items);
  });

  it.each(SAMPLES)('$date stores no text twice', ({ stamp, date }) => {
    // The defect the whole task exists to remove: the old page prints its 焦點
    // highlights and then prints the same sentences again under 分區.
    const texts = parsed(stamp, date).items.map((i) => tight(i.text));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it.each(SAMPLES)('$date keeps $focus items flagged focus', ({ stamp, date, focus }) => {
    expect(parsed(stamp, date).items.filter((i) => i.focus)).toHaveLength(focus);
  });

  it.each(SAMPLES)('$date leaves $unmatched 焦點 entries unmatched', ({ stamp, date, entries, unmatched }) => {
    const day = parsed(stamp, date);
    expect(day.focusEntries).toBe(entries);
    expect(day.unmatched).toHaveLength(unmatched);
  });

  it.each(SAMPLES)('$date gives $href items a source link', ({ stamp, date, href }) => {
    expect(parsed(stamp, date).items.filter((i) => i.href)).toHaveLength(href);
  });

  it('gives every item a region on a 2020 page, which has no 分區 heading', () => {
    // No 2020 page prints the word 分區, but every one of them still has the
    // four world-region banners and the bold country labels under them. A
    // parser that keyed on the heading would produce nothing here.
    expect(legacyHtml('20201231')).not.toContain('分區');
    const day = parsed('20201231', '2020-12-31');
    expect(day.items.length).toBeGreaterThan(0);
    expect(day.items.every((i) => i.region)).toBe(true);
    expect(day.items.filter((i) => i.href)).toHaveLength(0);
  });

  it('splits one country block into one record per sentence', () => {
    // 20201231 prints three separate 印度 stories in one <div>, separated by
    // <br><br>. They are three news items, not one paragraph.
    const india = parsed('20201231', '2020-12-31').items.filter((i) => i.region === '印度');
    expect(india).toHaveLength(3);
    expect(india[0].text).toBe('表示與中國的邊界問題談判沒有進展。');
    expect(india[2].text).toBe('安全部隊在喀什米爾擊斃3名民兵。');
  });

  it('carries a country label down to the items that follow it without one', () => {
    // 20260810 prints <b>美國</b> once and then two stories under it.
    const us = parsed('20260810', '2026-08-10').items.filter((i) => i.region === '美國');
    expect(us).toHaveLength(2);
    expect(us[1].text).toContain('拜登');
    expect(us[1].href).toMatch(/^https:\/\//);
  });

  it('keeps an unmatched 焦點 entry as an item of its own, with no region', () => {
    const day = parsed('20210213', '2021-02-13');
    expect(day.unmatched).toHaveLength(2);
    const loose = day.items.filter((i) => !i.region);
    expect(loose).toHaveLength(2);
    // Kept, flagged, and still only once.
    for (const entry of day.unmatched) {
      expect(day.items.filter((i) => tight(i.text) === tight(entry))).toHaveLength(1);
      expect(day.items.find((i) => tight(i.text) === tight(entry))?.focus).toBe(true);
    }
  });

  it('throws on a page whose 焦點 heading is gone, instead of writing an empty day', () => {
    const gutted = legacyHtml('20260810').replaceAll('焦點', '');
    expect(() => parseDay(gutted, '2026-08-10')).toThrow(/焦點/);
  });

  it('throws on a page with no items at all', () => {
    // A page with the 焦點 heading and nothing under it. Both halves come back
    // empty, so there is nothing to write — and no empty file is written.
    const gutted = '<body><p><b>焦點</b></p><div></div></body>';
    expect(() => parseDay(gutted, '2026-08-10')).toThrow(/no items/);
  });
});

describe('matchFocus — 焦點 becomes a flag, never a second copy', () => {
  const matchOn = (stamp: string) => {
    const day = parsed(stamp, dateOf(`${stamp}.html`));
    return day;
  };

  it('folds a verbatim highlight onto the one item it copies', () => {
    // 2026: the 焦點 entry is the 分區 item's text, character for character.
    const day = matchOn('20260810');
    const saudi = day.items.find((i) => i.region === '沙烏地阿拉伯');
    expect(saudi?.focus).toBe(true);
    expect(saudi?.text).toContain('沙烏地阿拉伯剛與土耳其');
    expect(day.unmatched).toHaveLength(0);
  });

  it('folds a 2020 highlight that quotes the country label as part of the sentence', () => {
    // 分區 prints <b>英國</b>下議院…; 焦點 prints 英國下議院… as one string.
    const uk = matchOn('20201231').items.filter((i) => i.region === '英國');
    expect(uk[0].text).toBe('下議院以521:73票通過脫歐協議。');
    expect(uk[0].focus).toBe(true);
    expect(uk[1].focus).toBeUndefined();
  });

  it('folds a highlight that quotes a whole country block onto every item in it', () => {
    // 焦點 joins both 美國 stories into one sentence. Both records are flagged,
    // and the joined text is stored nowhere.
    const day = matchOn('20201231');
    const us = day.items.filter((i) => i.region === '美國' && i.focus);
    expect(us.length).toBeGreaterThanOrEqual(2);
    expect(day.items.filter((i) => i.focus)).toHaveLength(5);
    expect(day.focusEntries).toBe(4);
  });

  it('matches on equality only — a highlight that merely starts the same is not folded', () => {
    const items = [{ region: '英國', text: '下議院以521:73票通過脫歐協議。', href: null, block: 1 }];
    const index = new Map<string, number>();
    for (const k of itemKeys(items[0])) index.set(k, 0);
    const blocks = blockKeys(items);
    expect(matchFocus('英國下議院以521:73票通過脫歐協議。', items, index, blocks)).toEqual([0]);
    // One more clause, so it is a different claim, so it is not the same item.
    expect(matchFocus('英國下議院以521:73票通過脫歐協議，首相強森簽署。', items, index, blocks)).toBeNull();
  });

  it('ignores the trailing full stop, which the two copies disagree about', () => {
    expect(key('下議院通過協議。')).toBe(key('下議院通過協議'));
    expect(key('下議院通過協議。')).not.toBe(key('下議院通過協議了'));
  });

  it('ignores whitespace inside a sentence, which the two copies also disagree about', () => {
    expect(key('伊朗抗爭群眾攻打Fars 省地方政府大樓。')).toBe(
      key('伊朗抗爭群眾攻打Fars省地方政府大樓。'),
    );
  });
});

describe('the page parts, picked out by markup rather than by href', () => {
  it('reads a source link from its abbr, so the footer Facebook link is never one', () => {
    // Every outbound href on a 2020 or 2021 page except the source links is the
    // association's own Facebook page. Nothing here trusts an href.
    const html = legacyHtml('20211215');
    expect(html).toContain('zh-tw.facebook.com');
    const day = parsed('20211215', '2021-12-15');
    for (const item of day.items) expect(item.href ?? '').not.toContain('facebook');
    expect(day.items.every((i) => (i.href ?? '').startsWith('http'))).toBe(true);
  });

  it('tells a country label apart from the six other bold headings on a page', () => {
    const el = (style: string, text: string) =>
      ({ tagName: 'B', getAttribute: () => style, textContent: text }) as unknown as Element;
    expect(countryName(el('font-size:30px;color:black;', '\t美國'))).toBe('美國');
    // The year heading is font-size:30px too, which is why the colour is checked.
    expect(countryName(el('font-size:30px; font-weight:1400; color:CadetBlue;', '2020'))).toBeNull();
    expect(countryName(el('font-size:60px;color:white;', '12'))).toBeNull();
    expect(countryName(el('font-size:80px; color:white;background-color:red;', '焦點'))).toBeNull();
  });

  it('recognises the four world-region banners and nothing else', () => {
    const img = (src: string) => ({ tagName: 'IMG', getAttribute: () => src }) as unknown as Element;
    for (const n of ['IndoAsia', 'EuroRussia', 'America', 'AsiaAfrica']) {
      expect(isBanner(img(`../images/${n}.jpg`))).toBe(true);
    }
    // The .png of the same name is the small marker used in 焦點, not a banner.
    expect(isBanner(img('images/IndoAsia.png'))).toBe(false);
    expect(isBanner(img('../images/DailyNews1.jpg'))).toBe(false);
    expect(isBanner(img('../images/FRAlogo.png'))).toBe(false);
  });

  it('strips the whitespace the legacy hrefs are authored with', () => {
    const anchor = (href: string) =>
      ({
        tagName: 'A',
        getAttribute: () => href,
        querySelector: () => ({ getAttribute: () => '原始新聞連結' }),
      }) as unknown as Element;
    expect(sourceHref(anchor('\thttps://www.reuters.com/x\t'))).toBe('https://www.reuters.com/x');
    expect(sourceHref(anchor('\n  \n'))).toBeNull();
  });

  it('drops the globe markers, which are decoration and not text', () => {
    expect(stripGlobes('\u{1F30F}美國宣布')).toBe('美國宣布');
    expect(stripGlobes('&#127757英國宣布')).toBe('英國宣布');
    expect(squash('  a \t b \n')).toBe('a b');
    expect(tight(' 550 億 歐元 ')).toBe('550億歐元');
  });

  it('finds the 焦點 block on both page shapes', () => {
    for (const { stamp } of SAMPLES) {
      const html = legacyHtml(stamp);
      // parseDay would throw if it could not, so this asserts the entries too.
      const day = parsed(stamp, dateOf(`${stamp}.html`));
      expect(day.focusEntries).toBeGreaterThan(0);
      expect(html).toContain('焦點');
    }
  });
});

describe('toYaml', () => {
  it('quotes the date, so it does not parse back out as a Date', () => {
    const out = toYaml({ date: '2026-08-10', items: [{ text: '甲' }] });
    expect(out).toContain('date: "2026-08-10"');
    const back = yaml.load(out) as Day;
    expect(typeof back.date).toBe('string');
  });

  it('round-trips a region, an href and a focus flag', () => {
    const day = { date: '2020-12-31', items: [{ region: '英國', text: '甲乙', href: 'https://x/y', focus: true }] };
    expect(yaml.load(toYaml(day))).toEqual(day);
  });

  it('omits region, href and focus rather than writing empty values', () => {
    const out = toYaml({ date: '2020-12-31', items: [{ text: '甲乙' }] });
    // The header comment mentions focus, so only the item lines are checked.
    const body = out.split('items:\n')[1];
    expect(body).not.toContain('region:');
    expect(body).not.toContain('href:');
    expect(body).not.toContain('focus:');
    expect(yaml.load(out)).toEqual({ date: '2020-12-31', items: [{ text: '甲乙' }] });
  });

  it('survives a text with a colon, a hash and a quote in it', () => {
    // All three are YAML syntax. This is why every value goes through
    // JSON.stringify rather than being written bare.
    const day = { date: '2022-06-01', items: [{ text: '他說：「#1」是 "first"' }] };
    expect(yaml.load(toYaml(day))).toEqual(day);
  });
});

describe('dateOf', () => {
  it('reads the date out of a day filename', () => {
    expect(dateOf('20260810.html')).toBe('2026-08-10');
    expect(dateOf('20201105.html')).toBe('2020-11-05');
  });

  it('refuses anything that is not one', () => {
    expect(() => dateOf('DailyNews.html')).toThrow();
    expect(() => dateOf('20260810.yaml')).toThrow();
  });
});

describe('the written day files', () => {
  const years = Object.keys(EXPECTED_BY_YEAR).sort();

  it.each(years)('writes %s files for year %s', (year) => {
    const files = readdirSync(`${OUT_DIR}/${year}`).filter((f) => f.endsWith('.yaml'));
    expect(files).toHaveLength(EXPECTED_BY_YEAR[year as unknown as keyof typeof EXPECTED_BY_YEAR]);
  });

  it('writes 2,087 files in total, one short of the 2,088 the index lists', () => {
    const total = years.reduce(
      (n, y) => n + readdirSync(`${OUT_DIR}/${y}`).filter((f) => f.endsWith('.yaml')).length,
      0,
    );
    expect(total).toBe(EXPECTED_TOTAL);
    expect(total).toBe(2087);
    // The old site answers 200 for this one with a 140-byte stub, so there is
    // nothing to extract. It is the coverage test's single allowed exception.
    expect(MISSING).toEqual(['2025-10-29']);
    expect(existsSync(`${OUT_DIR}/2025/20251029.yaml`)).toBe(false);
  });

  it.each(SAMPLES)('$date on disk equals what the parser produces', ({ stamp, date }) => {
    expect(written(stamp)).toEqual({ date, items: parsed(stamp, date).items });
  });

  it.each(SAMPLES)('$date parses under the collection schema', ({ stamp }) => {
    expect(() => dailyNewsDaySchema.parse(written(stamp))).not.toThrow();
  });

  it('names every file after the date inside it', () => {
    for (const year of years) {
      for (const file of readdirSync(`${OUT_DIR}/${year}`)) {
        if (!file.endsWith('.yaml')) continue;
        const stamp = file.replace(/\.yaml$/, '');
        expect(stamp).toMatch(/^\d{8}$/);
        expect(stamp.slice(0, 4)).toBe(year);
        expect(readFileSync(`${OUT_DIR}/${year}/${file}`, 'utf8')).toContain(
          `date: "${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}"`,
        );
      }
    }
  });

  it('writes no empty day', () => {
    // An empty items list would render as a day page with nothing on it, which
    // looks like content and is not. The schema rejects it; so does this.
    for (const year of years) {
      for (const file of readdirSync(`${OUT_DIR}/${year}`)) {
        if (!file.endsWith('.yaml')) continue;
        expect(readFileSync(`${OUT_DIR}/${year}/${file}`, 'utf8')).toMatch(/\n {2}- (region|text):/);
      }
    }
  });
});

describe('the schema', () => {
  it('takes an item with text alone', () => {
    expect(dailyNewsItemSchema.parse({ text: '甲乙' })).toEqual({ text: '甲乙' });
  });

  it('rejects an item with no text, and one with empty text', () => {
    expect(() => dailyNewsItemSchema.parse({ region: '美國' })).toThrow();
    expect(() => dailyNewsItemSchema.parse({ text: '' })).toThrow();
  });

  it('rejects an href with whitespace in it, which the legacy markup is full of', () => {
    expect(() => dailyNewsItemSchema.parse({ text: '甲', href: 'https://a b/c' })).toThrow();
    expect(() => dailyNewsItemSchema.parse({ text: '甲', href: '\thttps://a/b' })).toThrow();
  });

  it('rejects a day with an empty items list', () => {
    expect(() => dailyNewsDaySchema.parse({ date: '2026-08-10', items: [] })).toThrow();
  });

  it('rejects a Date, which is what keeps unquoted YAML dates out', () => {
    expect(() => dailyNewsDaySchema.parse({ date: new Date(), items: [{ text: '甲' }] })).toThrow();
  });
});

describe('readFocus and readItems on their own', () => {
  it('reads the 焦點 entries without the region marker', () => {
    const { parseHTML } = require('linkedom') as typeof import('linkedom');
    const { document } = parseHTML(legacyHtml('20201231'));
    const block = focusBlock(document)!;
    const entries = readFocus(block.container);
    expect(entries).toHaveLength(4);
    for (const e of entries) expect(e).not.toMatch(/[\u{1F30D}-\u{1F310}]/u);
    expect(entries[1]).toBe('英國下議院以521:73票通過脫歐協議。');
  });

  it('never collects the 分區 國際新聞 heading as an item', () => {
    const { parseHTML } = require('linkedom') as typeof import('linkedom');
    const { document } = parseHTML(legacyHtml('20260810'));
    const block = focusBlock(document)!;
    const items = readItems(document, block.container);
    // That heading is loose text between the 焦點 block and the first banner.
    for (const i of items) expect(i.text).not.toContain('分區');
    expect(items.every((i) => i.text.length > 0)).toBe(true);
  });
});
