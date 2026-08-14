import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { PUBLICATIONS, publicationUrl } from '../src/lib/publications';
import { LEGACY_ORIGIN } from '../src/lib/site-config.mjs';

/**
 * The list is hand-kept — there is no extractor — so what pins it is a diff
 * against the legacy page it came from. A mistyped filename here is a 404 on
 * the deployed site and nothing else complains, since the PDFs are not in this
 * repo to resolve against.
 */
const legacyButtons = (tree: '#PC' | '#mobile') => {
  const { document } = parseHTML(readFileSync('legacy/About.html', 'utf8'));
  const root = document.querySelector(tree)!;
  return [...root.querySelectorAll('a[href]')]
    .filter((a) => /\.pdf$/i.test(a.getAttribute('href')!.replace(/\s+/g, '')))
    .map((a) => ({
      file: a.getAttribute('href')!.replace(/\s+/g, '').replace(/^images\//i, ''),
      title: a.textContent!.replace(/\s+/g, ' ').trim(),
    }));
};

describe('About page publications', () => {
  it('is the legacy desktop tree, entry for entry and in its order', () => {
    expect(PUBLICATIONS).toEqual(legacyButtons('#PC'));
  });

  it('has sixteen entries', () => {
    expect(PUBLICATIONS).toHaveLength(16);
  });

  it('links every file at the legacy origin, which still serves the PDFs', () => {
    for (const p of PUBLICATIONS) {
      expect(publicationUrl(p.file)).toBe(`${LEGACY_ORIGIN}/images/${p.file}`);
    }
  });

  it('names no file twice', () => {
    expect(new Set(PUBLICATIONS.map((p) => p.file)).size).toBe(PUBLICATIONS.length);
    expect(new Set(PUBLICATIONS.map((p) => p.title)).size).toBe(PUBLICATIONS.length);
  });

  /**
   * The two trees drifted, and the mobile one is both shorter and staler. These
   * pin the resolution so a future "the mobile page said 2020" does not undo it.
   */
  it('takes the charter the mobile tree does not: 2024 (200), not 2020 (403)', () => {
    const files = PUBLICATIONS.map((p) => p.file);
    expect(files).toContain('FRAregulation2024.pdf');
    expect(files).not.toContain('FRAregulation2020.pdf');
    expect(legacyButtons('#mobile').map((p) => p.file)).toContain('FRAregulation2020.pdf');
  });

  it('takes the desktop spelling of the 2021 booklet', () => {
    expect(PUBLICATIONS.map((p) => p.file)).toContain('20210425.pdf');
    expect(PUBLICATIONS.map((p) => p.file)).not.toContain('20210425manual.pdf');
  });

  it('is longer than the mobile tree it supersedes', () => {
    expect(legacyButtons('#mobile')).toHaveLength(10);
  });
});
