import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QUIZ_SPLIT_HEADING, splitAtHeading, type ProseHeading } from '../src/lib/prose-split';
import { VALUES_TAB_PATH } from '../src/lib/values-tabs';
import { LOCALES } from '../src/lib/locale';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * 左右大測驗 is one Markdown file printed in two places: its opening in the hero
 * above the tab strip, the quiz itself below the strip (decision 31). The cut is
 * at `## 測驗開始`.
 *
 * The danger is a silent cut. If that heading is deleted or renamed, the two
 * plausible-looking wrong answers are "everything in the hero" and "everything
 * below the strip". Either builds a page nobody would report for months. These
 * tests pin that the build stops instead.
 */

const HEADINGS: ProseHeading[] = [
  { depth: 2, slug: 'what-is-x', text: '什麼是左膠?' },
  { depth: 2, slug: 'quiz', text: QUIZ_SPLIT_HEADING },
  { depth: 3, slug: 'q1', text: '第一題' },
];

const HTML =
  '<p>intro</p>\n<h2 id="what-is-x">什麼是左膠?</h2>\n<p>a</p>\n' +
  '<h2 id="quiz">測驗開始</h2>\n<h3 id="q1">第一題</h3>\n<p>b</p>\n';

describe('splitAtHeading', () => {
  it('cuts the HTML in two at the heading, keeping the heading below the cut', () => {
    const { above, below } = splitAtHeading(HTML, HEADINGS, QUIZ_SPLIT_HEADING, 'a.md');
    expect(above).toBe('<p>intro</p>\n<h2 id="what-is-x">什麼是左膠?</h2>\n<p>a</p>\n');
    expect(below).toBe('<h2 id="quiz">測驗開始</h2>\n<h3 id="q1">第一題</h3>\n<p>b</p>\n');
  });

  /** Nothing may be dropped and nothing may be printed twice. */
  it('loses nothing: the two halves joined are the whole file again', () => {
    const { above, below } = splitAtHeading(HTML, HEADINGS, QUIZ_SPLIT_HEADING, 'a.md');
    expect(above + below).toBe(HTML);
  });

  it('throws, naming the file and the heading, when the heading is gone', () => {
    const without = HEADINGS.filter((h) => h.text !== QUIZ_SPLIT_HEADING);
    expect(() => splitAtHeading(HTML, without, QUIZ_SPLIT_HEADING, 'left-or-right/zh-tw.md'))
      .toThrowError(/left-or-right\/zh-tw\.md has no heading "測驗開始"/);
  });

  /** A rename is the likeliest way to lose it, so the message lists what is there. */
  it('lists the headings the file does have, so the rename is easy to spot', () => {
    const renamed = HEADINGS.map((h) =>
      h.text === QUIZ_SPLIT_HEADING ? { ...h, text: '開始測驗' } : h,
    );
    expect(() => splitAtHeading(HTML, renamed, QUIZ_SPLIT_HEADING, 'a.md'))
      .toThrowError(/Headings in the file: .*## 開始測驗/);
  });

  it('throws when the file has no headings at all', () => {
    expect(() => splitAtHeading('<p>x</p>', [], QUIZ_SPLIT_HEADING, 'a.md'))
      .toThrowError(/the file has no headings at all/);
  });

  /** Two headings of the same wording give two possible cuts, so neither is taken. */
  it('throws when the heading appears twice', () => {
    const twice = [...HEADINGS, { depth: 2, slug: 'quiz-1', text: QUIZ_SPLIT_HEADING }];
    expect(() => splitAtHeading(HTML, twice, QUIZ_SPLIT_HEADING, 'a.md'))
      .toThrowError(/2 headings reading "測驗開始"/);
  });

  /** The id is what the cut is found by, so a renderer change must not pass silently. */
  it('throws when the heading is in the file but its id is not in the HTML', () => {
    expect(() => splitAtHeading('<p>intro</p><h2>測驗開始</h2>', HEADINGS, QUIZ_SPLIT_HEADING, 'a.md'))
      .toThrowError(/is not in the rendered HTML/);
  });
});

// Skipped when dist/ doesn't exist, matching tests/legacy-map.test.ts.
describe.skipIf(!existsSync(distDir))('the split 左右大測驗 page (requires a prior build)', () => {
  const quizPage = (locale: string) =>
    readFileSync(`${distDir}${locale}/${VALUES_TAB_PATH.leftOrRight}index.html`, 'utf8');

  const halves = (html: string) => {
    // The hero ends where the page's main content starts: the quiz.
    const start = html.indexOf('<article class="event quiz"');
    expect(start, 'no quiz on the quiz page').toBeGreaterThan(-1);
    return { above: html.slice(0, start), below: html.slice(start) };
  };

  /**
   * All three locales, because ja and en have no file of their own: they fall
   * back to left-or-right/zh-tw.md, and the cut has to work on the fallback too.
   */
  it.each(LOCALES)('puts the opening in the hero and the quiz below it (%s)', (locale) => {
    const { above, below } = halves(quizPage(locale));

    expect(above, 'the introduction is not in the hero').toContain('台灣長年來政治只分藍綠');
    expect(above, '什麼是左膠? is not in the hero').toContain('什麼是左膠?');
    expect(above, '測驗開始 leaked into the hero').not.toContain('測驗開始');

    expect(below, 'the quiz does not start at 測驗開始').toContain('<h2 id="測驗開始">測驗開始</h2>');
    expect(below, '什麼是左膠? is repeated below the hero').not.toContain('什麼是左膠?');
  });

  /** The first thing under the hero is the quiz, with nothing in between. */
  it('starts the main content at 測驗開始, immediately under the hero', () => {
    const { above, below } = halves(quizPage('zh-tw'));
    expect(above.trimEnd().endsWith('</div>')).toBe(true);
    // The submenu stands above the hero, in the light strip under the header.
    expect(above.indexOf('<nav class="tab-strip"')).toBeLessThan(above.indexOf('class="values-hero"'));
    expect(below.startsWith('<article class="event quiz"><div class="event-body"><h2 id="測驗開始">'))
      .toBe(true);
  });

  /** One h1, and it is the page's own long title, not the section's name. */
  it.each(LOCALES)('gives the %s quiz page one h1, in its hero', (locale) => {
    const html = quizPage(locale);
    expect(html.match(/<h1[ >]/g) ?? []).toHaveLength(1);
    const { above } = halves(html);
    expect(above).toContain('<h1 class="page-title"');
    expect(above).toContain('你是左派還是右派？大測驗');
  });
});
