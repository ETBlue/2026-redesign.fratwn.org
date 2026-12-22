// The press links under an event are printed once, under 相關報導.
//
// The first migration also copied each press link's label into the event's
// prose, so the event page printed every label twice: as plain text at the end
// of the story, and again as links. scripts/migrate-legacy.mjs no longer does
// that, and the copies were removed from the content. This test reads every
// event's prose in all three locales, so a re-run of an old script, or a
// hand edit, cannot bring them back.
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import yaml from 'js-yaml';
import { isPressLabel, pressLabelParagraphs } from '../src/lib/events';

describe('isPressLabel', () => {
  const sources = ['民視新聞報導', '新唐人電視台報導· 之一', '工商時報報導', '大紀元報導'];

  it('matches a paragraph that is exactly one label', () => {
    expect(isPressLabel('民視新聞報導', sources)).toBe(true);
  });

  it('matches a label that wraps across a line break', () => {
    expect(isPressLabel('新唐人電視台報導·\n之一', sources)).toBe(true);
  });

  it('matches a paragraph made only of labels, one per line, with CRLF', () => {
    expect(isPressLabel('工商時報報導\r\n大紀元報導', sources)).toBe(true);
  });

  it('does not match prose that names a source', () => {
    expect(isPressLabel('民視新聞報導指出，演訓規模達百人。', sources)).toBe(false);
  });

  it('does not match when one line is not a label', () => {
    expect(isPressLabel('工商時報報導\n其他文字', sources)).toBe(false);
  });

  it('does not match an empty paragraph', () => {
    expect(isPressLabel('  ', sources)).toBe(false);
  });

  it('finds the label paragraphs of a body', () => {
    expect(pressLabelParagraphs('正文。\n\n民視新聞報導\n\n大紀元報導', sources))
      .toEqual(['民視新聞報導', '大紀元報導']);
  });
});

describe('event prose', () => {
  const base = 'src/content/events';
  const ids = readdirSync(base);

  it('reads the whole collection', () => {
    expect(ids.length).toBeGreaterThan(50);
  });

  it('never repeats a press-link label as a paragraph of the story', () => {
    const found: string[] = [];
    for (const id of ids) {
      const ev = yaml.load(readFileSync(`${base}/${id}/event.yaml`, 'utf8')) as {
        links?: { source: string }[];
      };
      const sources = (ev.links ?? []).map((l) => l.source);
      for (const locale of ['zh-tw', 'ja', 'en']) {
        const file = `${base}/${id}/${locale}.md`;
        if (!existsSync(file)) continue;
        const body = readFileSync(file, 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
        for (const p of pressLabelParagraphs(body, sources)) found.push(`${id}/${locale}: ${p.trim()}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('keeps the story of 20250426 and its 16 press links', () => {
    const body = readFileSync(`${base}/20250426/zh-tw.md`, 'utf8');
    expect(body).toContain('總規模達百人');
    expect(body).not.toMatch(/\n民視新聞報導\s*(\n|$)/);
    const ev = yaml.load(readFileSync(`${base}/20250426/event.yaml`, 'utf8')) as { links: unknown[] };
    expect(ev.links).toHaveLength(16);
  });
});
