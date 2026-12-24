// tests/countries.test.ts
// 國際交流 by country: the data of the events and the row of countries.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COUNTRY_NAME, ALL_LABEL, countryGroups, countryRow, eventsOf, countryPath } from '../src/lib/countries';
import { LOCALES } from '../src/lib/locale';

const dir = fileURLToPath(new URL('../src/content/events/', import.meta.url));
const events = readdirSync(dir).map((id) => {
  const yaml = readFileSync(`${dir}${id}/event.yaml`, 'utf8');
  const countries = yaml.match(/^countries: \[([^\]]*)\]$/m)?.[1].split(',').map((c) => c.trim()).filter(Boolean);
  return { id, section: yaml.match(/^section: (\w+)$/m)![1], data: { date: yaml.match(/^date: "([^"]+)"/m)![1], countries } };
});
const international = events.filter((e) => e.section === 'international');

describe('the countries of the events', () => {
  it('every event of 國際交流 has at least one country', () => {
    expect(international.length).toBeGreaterThan(10);
    expect(international.filter((e) => !e.data.countries?.length).map((e) => e.id)).toEqual([]);
  });

  it('every code is two lower-case letters and has a name in all three locales', () => {
    for (const e of international) for (const code of e.data.countries!) {
      expect(code, e.id).toMatch(/^[a-z]{2}$/);
      for (const locale of LOCALES) expect(COUNTRY_NAME[code]?.[locale], `${e.id} ${code} ${locale}`).toBeTruthy();
    }
  });

  it('no event names a country twice, and none of 國際交流 is marked tw', () => {
    for (const e of international) {
      expect(new Set(e.data.countries).size, e.id).toBe(e.data.countries!.length);
      expect(e.data.countries, e.id).not.toContain('tw');
    }
  });

  it('an event of 國內活動 has no countries', () => {
    expect(events.filter((e) => e.section !== 'international' && e.data.countries).map((e) => e.id)).toEqual([]);
  });
});

describe('the row of countries', () => {
  const ev = (date: string, countries: string[]) => ({ data: { date, countries } });
  const list = [ev('2026-04-11', ['us', 'jp', 'kr', 'ph']), ev('2025-01-06', ['us']), ev('2023-08-24', ['jp']), ev('2021-02-19', ['au']), ev('2020-04-28', ['jp'])];

  it('orders the countries by count, then by newest event, then by first mention', () => {
    expect(countryGroups(list).map((g) => [g.code, g.count])).toEqual([['jp', 3], ['us', 2], ['kr', 1], ['ph', 1], ['au', 1]]);
  });

  it('starts with "all" and its total; one item is active', () => {
    const first = countryRow(list, 'zh-tw', '');
    expect(first[0]).toEqual({ path: 'international/', label: ALL_LABEL['zh-tw'], count: 5, current: true });
    expect(first.slice(1).map((r) => r.label)).toEqual(['日本', '美國', '韓國', '菲律賓', '澳洲']);
    const jp = countryRow(list, 'en', 'jp');
    expect(jp.filter((r) => r.current).map((r) => [r.path, r.label, r.count])).toEqual([[countryPath('jp'), 'Japan', 3]]);
  });

  it('an event with two countries is in both lists', () => {
    expect(eventsOf(list, 'jp').map((e) => e.data.date)).toEqual(['2026-04-11', '2023-08-24', '2020-04-28']);
    expect(eventsOf(list, 'us').map((e) => e.data.date)).toEqual(['2026-04-11', '2025-01-06']);
  });

  it('the row of the real events: 全部 14, then 日本 and 美國', () => {
    const row = countryRow(international, 'zh-tw', '');
    expect(row[0].count).toBe(international.length);
    expect(row.slice(1, 3).map((r) => r.label)).toEqual(['日本', '美國']);
    expect(row.slice(1).reduce((n, r) => n + r.count, 0)).toBeGreaterThanOrEqual(international.length);
  });
});
