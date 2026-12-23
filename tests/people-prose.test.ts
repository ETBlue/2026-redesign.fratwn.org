// Each person's text file holds that person's lines and nothing else.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { personLines, PERSON_LINE_LIMIT } from '../src/lib/person-prose';

const root = fileURLToPath(new URL('../src/content/people/', import.meta.url));
const ids = readdirSync(root).filter((d) => /^\d+$/.test(d)).sort();
const LOCALES = ['zh-tw', 'ja', 'en'] as const;
const read = (id: string, locale: string) => {
  const p = `${root}${id}/${locale}.md`;
  return existsSync(p) ? readFileSync(p, 'utf8') : undefined;
};
const front = (md: string, key: string) => md.match(new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, 'm'))?.[1];

describe('personLines', () => {
  it('reads the list lines under the front matter', () => {
    expect(personLines('---\nname: "甲"\nrole: "乙"\n---\n\n- one\n- two\n')).toEqual(['one', 'two']);
    expect(personLines('---\nname: "甲"\n---\n')).toEqual([]);
  });
});

describe('the people files', () => {
  it('there are 22 people, each with a TW Mandarin file', () => {
    expect(ids).toHaveLength(22);
    for (const id of ids) expect(read(id, 'zh-tw'), id).toBeDefined();
  });

  // The old page did not close the last member's block before the list of
  // events and the contact details. A text file must stop where the person stops.
  it('a file holds only that person: a few lines, no dates, no contact details', () => {
    for (const id of ids) {
      for (const locale of LOCALES) {
        const md = read(id, locale);
        if (!md) continue;
        const lines = personLines(md);
        expect(lines.length, `${id}/${locale} line count`).toBeLessThanOrEqual(PERSON_LINE_LIMIT);
        for (const line of lines) {
          expect(line, `${id}/${locale} holds a date`).not.toMatch(/^~?\d{1,4}\.\d{1,2}(\.\d{1,2})?/);
          expect(line, `${id}/${locale} holds contact details`).not.toMatch(/@|Tel[：:]|Account|050-0902|Address/);
          expect(line.length, `${id}/${locale} line is too long: ${line.slice(0, 60)}`).toBeLessThan(260);
        }
      }
    }
  });

  it('a translation has about as many lines as the TW Mandarin file, and never none', () => {
    for (const id of ids) {
      const zh = personLines(read(id, 'zh-tw')!).length;
      for (const locale of ['ja', 'en'] as const) {
        const md = read(id, locale);
        if (!md) continue;
        const n = personLines(md).length;
        expect(Math.abs(n - zh), `${id}/${locale}: ${n} lines, TW Mandarin has ${zh}`).toBeLessThanOrEqual(1);
        if (zh > 0) expect(n, `${id}/${locale} has no line`).toBeGreaterThan(0);
      }
    }
  });

  it('no line of the timeline is in a person file', () => {
    for (const locale of LOCALES) {
      const about = readFileSync(fileURLToPath(new URL(`../src/content/pages/about/${locale}.md`, import.meta.url)), 'utf8');
      const entries = [...about.matchAll(/^- \*\*[^*]+\*\* (.+)$/gm)].map((m) => m[1].trim());
      expect(entries.length).toBeGreaterThan(30);
      for (const id of ids) {
        const lines = personLines(read(id, locale) ?? '');
        for (const line of lines) expect(entries.includes(line), `${id}/${locale}: ${line.slice(0, 50)}`).toBe(false);
      }
    }
  });

  // On the old page "Dr." and "Prof." stand before the name, after the role's line break.
  it('a title such as Dr. belongs to the name, not to the end of the role', () => {
    for (const id of ids) {
      const md = read(id, 'en');
      if (!md) continue;
      expect(front(md, 'role'), `${id} role`).not.toMatch(/\b(Dr|Prof)\.$/);
    }
    expect(front(read('01', 'en')!, 'role')).toBe('Chairman of the Board');
    expect(front(read('01', 'en')!, 'prefix')).toBe('Dr.');
    expect(front(read('09', 'en')!, 'prefix')).toBe('Prof.');
  });
});
