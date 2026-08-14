import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import yaml from 'js-yaml';
import {
  dayLink,
  parseDailyNews,
  tighten,
  toYaml,
  SOURCES,
  EXPECTED_TOTAL,
  EXPECTED_BY_YEAR,
  LEGACY_ORIGIN,
} from '../scripts/extract-daily-news.mjs';
import { dailyNewsSchema, dailyNewsArchiveSchema } from '../src/content/schema';
import { buildYearNav } from '../src/lib/year-nav';

interface Day {
  date: string;
  href: string;
}

const ARCHIVE = 'src/content/daily-news/archive.yaml';
const legacy = (file: string) => readFileSync(file, 'utf8');
const raw = () => readFileSync(ARCHIVE, 'utf8');
const written = () => yaml.load(raw()) as { items: Day[] };
const yearOf = (d: Day) => d.date.slice(0, 4);

const countBy = (items: Day[]) =>
  items.reduce<Record<string, number>>((acc, d) => ({ ...acc, [yearOf(d)]: (acc[yearOf(d)] ?? 0) + 1 }), {});

describe('parseDailyNews — the day-link selector', () => {
  // The regression that matters most, and the one that emptied this page once
  // already: a selector that silently stops matching leaves an intact-looking
  // page with nothing on it, instead of failing.
  it.each(SOURCES)('finds exactly $expected day links in $file', ({ file, expected }) => {
    expect(parseDailyNews(legacy(file)).days).toHaveLength(expected);
  });

  it('finds 2,088 day pages in total across the six index files', () => {
    const total = SOURCES.reduce((n, { file }) => n + parseDailyNews(legacy(file)).days.length, 0);
    expect(total).toBe(EXPECTED_TOTAL);
    expect(total).toBe(2088);
  });

  it('never matches the year buttons that link the other index files', () => {
    // DailyNews.html ends with <a href="DailyNews2024.html"><div class="year">.
    // An href-shaped filter alone would let those through — "2024" is four
    // digits too — so the day tile's own class is what selects a day.
    for (const { file } of SOURCES) {
      for (const d of parseDailyNews(legacy(file)).days) {
        expect(d.href).not.toContain('DailyNews');
      }
    }
  });

  it('skips the 77 non-day links in the 2020 index rather than emitting them', () => {
    // DailyNews2020.html lists 126 entries in identical `div.daily` markup, but
    // 77 of them are 2020 editions published on peoplenews.tw, not day pages on
    // this site. They are counted and reported, never silently dropped.
    const { days, skipped, anchors } = parseDailyNews(legacy('legacy/DailyNews2020.html'));
    expect(anchors).toBe(126);
    expect(days).toHaveLength(49);
    expect(skipped).toBe(77);
  });

  it('emits no Z*.html opinion page, which shares the 2020news/ directory', () => {
    for (const { file } of SOURCES) {
      for (const d of parseDailyNews(legacy(file)).days) {
        expect(d.href).not.toMatch(/\/Z[^/]*\.html$/i);
        expect(d.href).toMatch(/\/(?:\d{4}news\/)?\d{8}\.html$/);
      }
    }
  });
});

describe('dayLink — the two legacy URL patterns', () => {
  it('resolves a root-level day page from DailyNews.html', () => {
    expect(dayLink('20260810.html')).toEqual({
      date: '2026-08-10',
      href: `${LEGACY_ORIGIN}/20260810.html`,
    });
  });

  it('resolves a <year>news/ day page from a yearly index', () => {
    expect(dayLink('2024news/20241231.html')).toEqual({
      date: '2024-12-31',
      href: `${LEGACY_ORIGIN}/2024news/20241231.html`,
    });
  });

  it('strips the literal newlines the legacy href is authored with', () => {
    // The real markup is href="\t20260810\n.html".
    expect(dayLink('\t20260810\n.html')).toEqual({
      date: '2026-08-10',
      href: `${LEGACY_ORIGIN}/20260810.html`,
    });
    expect(tighten('\t2020news/20201105\n.html')).toBe('2020news/20201105.html');
  });

  it('returns null for a link that is not a day page at all', () => {
    expect(dayLink('https://www.peoplenews.tw/news/cb23e81e-40c0')).toBeNull();
    expect(dayLink('DailyNews2024.html')).toBeNull();
    expect(dayLink('2020news/Z20210309.html')).toBeNull();
    expect(dayLink('index.html')).toBeNull();
  });

  it('throws on a day-shaped href with an impossible date instead of emitting it', () => {
    expect(() => dayLink('20210230.html')).toThrow();
    expect(() => dayLink('19000101.html')).toThrow();
  });

  it('throws when a day page is filed under the wrong year directory', () => {
    expect(() => dayLink('2023news/20241231.html')).toThrow();
  });
});

describe('the written archive', () => {
  it('holds all 2,088 day pages', () => {
    expect(written().items).toHaveLength(EXPECTED_TOTAL);
  });

  it('matches the per-year counts of the legacy index', () => {
    expect(countBy(written().items)).toEqual({
      '2026': 222, '2025': 365, '2024': 366, '2023': 365, '2022': 365, '2021': 356, '2020': 49,
    });
    // The same numbers the extractor refuses to run without.
    expect(countBy(written().items)).toEqual(
      Object.fromEntries(Object.entries(EXPECTED_BY_YEAR).map(([y, n]) => [y, n])),
    );
  });

  it('parses under the collection schema', () => {
    expect(() => dailyNewsArchiveSchema.parse(written())).not.toThrow();
  });

  it('quotes every date, so none of them becomes a native Date', () => {
    for (const line of raw().split('\n')) {
      if (line.trimStart().startsWith('- date:')) {
        expect(line).toMatch(/^\s*- date: "\d{4}-\d{2}-\d{2}"$/);
      }
    }
  });

  it('gives every date as a string once parsed, never a Date', () => {
    for (const d of written().items) {
      expect(typeof d.date, String(d.date)).toBe('string');
      expect(d.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('rejects a Date object at the schema, which is what keeps unquoted YAML out', () => {
    expect(() =>
      dailyNewsSchema.parse({ date: new Date(), href: `${LEGACY_ORIGIN}/20260810.html` }),
    ).toThrow();
  });

  it('gives every entry an absolute URL on the legacy origin', () => {
    for (const d of written().items) {
      expect(d.href.startsWith(`${LEGACY_ORIGIN}/`), d.href).toBe(true);
      expect(() => new URL(d.href)).not.toThrow();
      expect(new URL(d.href).pathname).toMatch(/^\/(?:\d{4}news\/)?\d{8}\.html$/);
    }
  });

  it('keeps both URL patterns, one per index shape', () => {
    const paths = written().items.map((d) => new URL(d.href).pathname);
    expect(paths.filter((p) => /^\/\d{8}\.html$/.test(p))).toHaveLength(587);
    expect(paths.filter((p) => /^\/\d{4}news\/\d{8}\.html$/.test(p))).toHaveLength(1501);
  });

  it('leaves no whitespace anywhere in an emitted href', () => {
    for (const d of written().items) expect(d.href).not.toMatch(/\s/);
    // Also in the file itself, where a newline inside the quotes would parse
    // back out as a space rather than failing.
    expect(raw()).not.toMatch(/href: "[^"]*\s[^"]*"/);
  });

  it("has each href's filename agree with its date", () => {
    for (const d of written().items) {
      expect(d.href).toContain(`${d.date.replaceAll('-', '')}.html`);
    }
  });

  it('lists every date exactly once, newest first', () => {
    const dates = written().items.map((d) => d.date);
    expect(new Set(dates).size).toBe(dates.length);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(dates[0]).toBe('2026-08-10');
    expect(dates.at(-1)).toBe('2020-11-05');
  });

  it('synthesises no day the legacy index does not list', () => {
    // 2021 is nine days short of a full year and 2020 starts in November. Those
    // gaps are real: the pages are absent from the live site too.
    const dates = new Set(written().items.map((d) => d.date));
    expect(dates.has('2021-01-01')).toBe(true);
    expect(dates.size).toBe(EXPECTED_TOTAL);
    expect(countBy(written().items)['2021']).toBe(356);
    expect(countBy(written().items)['2021']).toBeLessThan(365);
  });
});

describe('toYaml', () => {
  it('quotes the date and the href', () => {
    const out = toYaml([{ date: '2026-08-10', href: `${LEGACY_ORIGIN}/20260810.html` }]);
    expect(out).toContain('  - date: "2026-08-10"');
    expect(out).toContain('    href: "https://www.fratwn.org/20260810.html"');
  });

  it('round-trips through YAML as strings, not Dates', () => {
    const out = toYaml([{ date: '2020-11-05', href: `${LEGACY_ORIGIN}/2020news/20201105.html` }]);
    const [item] = (yaml.load(out) as { items: Day[] }).items;
    expect(typeof item.date).toBe('string');
    expect(dailyNewsSchema.parse(item)).toEqual(item);
  });
});

describe('the year nav on a single-page archive', () => {
  const years = Object.entries(EXPECTED_BY_YEAR)
    .map(([year, count]) => ({ year: Number(year), count }))
    .sort((a, b) => b.year - a.year);

  it('keys the newest year by its number when no recentLabel is given', () => {
    // Every year is on the one page, so none of them is 最新 at a different URL.
    const nav = buildYearNav(years, { currentKey: '' });
    expect(nav.tabs[0]).toMatchObject({ key: '2026', label: '2026', count: 222 });
    expect(nav.tabs.map((t) => t.key)).toEqual(
      ['2026', '2025', '2024', '2023', '2022', '2021', '2020'],
    );
  });

  it('still labels the newest year 最新 when one is given, as the sections do', () => {
    const nav = buildYearNav(years, { currentKey: 'recent', recentLabel: '最新' });
    expect(nav.tabs[0]).toMatchObject({ key: 'recent', label: '最新', current: true });
  });

  it('fits all seven years without collapsing any into 更早', () => {
    const nav = buildYearNav(years, { currentKey: '' });
    expect(nav.tabs).toHaveLength(7);
    expect(nav.collapsed).toEqual([]);
    expect(nav.tabs.some((t) => t.current)).toBe(false);
  });
});
