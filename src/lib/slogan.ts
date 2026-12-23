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
// **The transcription was checked against the pictures on 2026-09-25.** All
// three files were fetched from the live site and rendered, and every headline,
// value word and bridge line below matches what the artwork says, down to the 樑
// of 聯繫橋樑. One thing had been left out: the 福和會 of the Chinese image.
//
// `name` is the one field here that is **not** all transcription. Chinese is:
// the artwork sets 福和會 as type. Japanese and English are not, because their
// artwork sets no name at all — it puts the FRA globe logo mark in that slot.
// The owner chose the wording for those two on 2026-09-27. See `name` below.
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

  /**
   * The organisation's own name, beside the bridge line.
   *
   * **This is the one field in this module that is not all transcription**, and
   * it is the one place in this section where the site says something the
   * artwork does not. The three images were rendered and read on 2026-09-25, and
   * they fill that slot differently:
   *
   * - `FRAslogan.svg` sets 福和會 as type — three teal characters stacked
   *   vertically, left of the bridge panel. The Chinese line below is that.
   * - `FRAsloganJP.svg` and `FRAsloganEN.svg` put the **FRA globe logo mark**
   *   there instead. Neither spells a name in type, in any language.
   *
   * **Owner decision, 2026-09-27: Japanese and English take the footer's
   * wording** — 福和会 and FRA Taiwan — so that the three blocks match and the
   * site names the organisation the same way in each language. Those two strings
   * come from `NAME` in src/components/SiteFooter.astro, which was taken from
   * each locale's own legacy footer. They are 福和會's own words about itself,
   * just not the words in this picture.
   *
   * **If 福和會 ever gives its own Japanese or English wording for this line,
   * this is where it changes** — here, not in the footer. The two tables are
   * separate on purpose: the footer signs off with the registered name and
   * Chinese there is 社團法人福和會, where the slogan's Chinese is the artwork's
   * shorter 福和會.
   *
   * Since 2026-12-23 the home hero and the footer show the name as a wordmark
   * (NameMark.astro). On English pages that wordmark spells the full name,
   * "Formosa Republican Association"; this field is still the short English
   * name, printed in the header lockup and in the slogan block.
   *
   * Still **optional**, although all three locales fill it today. A locale added
   * later may have no name for this block, and Slogan.astro already omits the
   * line rather than printing an empty one — the same shape `values` has.
   */
  name?: string;
}

export const SLOGANS: Record<Locale, Slogan> = {
  'zh-tw': {
    headline: { emphasis: '保守價值', separator: ' ', rest: '並非守舊' },
    values: ['穩健', '務實', '傳承', '發展'],
    bridge: ['台灣與全球保守價值的聯繫橋樑'],
    // The only one of the three the artwork sets in type.
    name: '福和會',
  },
  ja: {
    headline: { emphasis: '保守的な価値', separator: '', rest: 'は時代遅れではありません' },
    values: ['安定', '実用', '持続', '発展'],
    bridge: ['台湾と世界、保守主義価値観の架け橋'],
    // Not from the artwork, which puts the FRA globe mark here. The footer's
    // Japanese name, by owner decision — see `Slogan.name`.
    name: '福和会',
  },
  en: {
    headline: {
      emphasis: 'Conservative Value is Right!',
      separator: ' ',
      rest: 'Conservatism is the Foundation of Social Stability and Continuity',
    },
    // No values line: see `Slogan.values`. English really has none.
    bridge: [
      'Promote Conservative Value in Taiwan',
      'Link Taiwan to Global Conservative Society',
    ],
    // Not from the artwork, which puts the FRA globe mark here. The footer's
    // English name, by owner decision — see `Slogan.name`.
    name: 'FRA Taiwan',
  },
};
