import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { PUBLICATIONS, publicationUrl } from '../src/lib/publications';

/**
 * The list is hand-kept — there is no extractor — so what pins it is a diff
 * against the legacy page it came from. A mistyped filename here used to be a
 * 404 on the deployed site with nothing to catch it. The PDFs now live in
 * src/assets/publications/, so a second check can resolve each name against
 * the disk.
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

  /**
   * Decision 18: the old origin is shut down at launch, so a link to it is a
   * dead link. Every PDF is served by this site now.
   */
  it('links no file at the old origin', () => {
    for (const p of PUBLICATIONS) {
      const url = publicationUrl(p.file);
      expect(url).not.toContain('fratwn.org');
      expect(url).not.toMatch(/^https?:/);
      expect(url).toContain(p.file.replace(/\.pdf$/, ''));
    }
  });

  /**
   * The names come from a frozen HTML snapshot, so nothing else would notice a
   * file that was never fetched or was written empty by a failed download.
   */
  it('has every file on disk, with a non-zero size', () => {
    for (const p of PUBLICATIONS) {
      const path = `src/assets/publications/${p.file}`;
      const size = statSync(path).size;
      expect(size, `${path} is empty`).toBeGreaterThan(0);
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
