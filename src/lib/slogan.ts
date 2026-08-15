// src/lib/slogan.ts
// The organisation's slogan, shown on the conservative-values/ page.
//
// The legacy site carries this only as `images/FRAslogan{,JP,EN}.svg`: three
// files in which the type has been converted to outlines. There is no <text>
// element in any of them, so the words are invisible to search engines, to
// screen readers and to the browser translation the rest of this site leans on
// (decision 11) — and the Japanese one spends 424 KB of path data saying nine
// words. The text below was transcribed from those images and is re-set as HTML
// text; the SVGs are not imported, embedded or linked anywhere.
//
// The three wordings are **not** translations of one another. They are the
// organisation's own parallel copy, and they differ in structure, not only in
// language — see `values` and `bridge` below. Like the opinion lists, each
// locale is self-contained and there is no fallback chain; do not "harmonise"
// them into a matching shape.
import type { Locale } from './locale';

export interface Slogan {
  /**
   * The claim, in two parts, as the legacy artwork sets it: a phrase carrying
   * the assertion, set in the accent colour, and the rest of the sentence in
   * plainer type. Set on one line — `保守價值 並非守舊`.
   *
   * `separator` is what goes between them, and it is per-locale copy rather
   * than a CSS margin because it is not decoration:
   *
   * - Japanese takes **nothing**. `rest` there opens with the particle は,
   *   which binds to the noun before it; a space would read as a typo.
   * - Chinese takes a space, as two separate four-character phrases.
   * - English takes a space because it is running text — and it must be a real
   *   character, not a margin, or there is no line-break opportunity between
   *   the two and the join overflows a phone.
   */
  headline: { emphasis: string; separator: ' ' | ''; rest: string };

  /**
   * The four values under the headline — 穩健 務實 傳承 發展.
   *
   * **Absent in English**, which is why this is optional rather than an array
   * that is sometimes empty: the English artwork has no four-value line at all,
   * and inventing one would be putting words in the organisation's mouth. The
   * component omits the row entirely rather than emitting an empty list.
   */
  values?: readonly [string, string, string, string];

  /**
   * The line(s) under the rule, about linking Taiwan to conservatives abroad.
   *
   * An array because the count is genuinely per-locale: Chinese and Japanese
   * each say it in one line, English splits the same idea into two — promoting
   * the value at home, and the link outward.
   */
  bridge: readonly string[];
}

export const SLOGANS: Record<Locale, Slogan> = {
  'zh-tw': {
    headline: { emphasis: '保守價值', separator: ' ', rest: '並非守舊' },
    values: ['穩健', '務實', '傳承', '發展'],
    bridge: ['台灣與全球保守價值的聯繫橋樑'],
  },
  ja: {
    headline: { emphasis: '保守的な価値', separator: '', rest: 'は時代遅れではありません' },
    values: ['安定', '実用', '持続', '発展'],
    bridge: ['台湾と世界、保守主義価値観の架け橋'],
  },
  en: {
    headline: {
      emphasis: 'Conservative Value is Right!',
      separator: ' ',
      rest: 'Conservatism is the Foundation of Social Stability and Continuity',
    },
    // No values line: see `Slogan.values`.
    bridge: [
      'Promote Conservative Value in Taiwan',
      'Link Taiwan to Global Conservative Society',
    ],
  },
};
