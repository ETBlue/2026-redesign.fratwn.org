// src/lib/value-points.ts
// What the 保守價值 hero says under the slogan: the six value bullets in TW
// Mandarin and Japanese, the Barry Goldwater quotation in English.
//
// One slot, filled with what each language actually has. VALUE_POINTS holds the
// bullets and VALUE_QUOTE holds the quotation; no locale has both, and every
// locale has one of the two.
//
// A third export, VALUE_POINTS_EN_DRAFT, is not part of that slot. It is a
// draft English translation of the six TW Mandarin bullets, made for the table
// with the six points (ValueTable.astro): the home hero and the first tab of
// 保守價值. See its own comment.
//
// The six value bullets of 保守價值 — 以穩健的方式…, 尊重個人權利…, and the rest.
//
// They used to be the opening list of
// `src/content/pages/conservative-values/<locale>.md`. Owner decision 30 moved
// them into the section's hero, which then showed on all three tabs; decision 31
// gave each page its own hero, so they are on the landing page alone again.
//
// They stay data here, the way src/lib/slogan.ts holds the slogan, for two
// reasons. The hero composes that page in a fixed order — h1, slogan, these
// lines, then the page's Markdown prose — and prose arrives as one block, so the
// order cannot be built from Markdown alone. And the English slot is a quotation
// with an off-site link, which needs the site's own new-tab and ↗ treatment that
// Markdown cannot give it. One module holds both fillings of that slot.
//
// **The three wordings are not translations of one another**, exactly as the
// slogan's are not. Each locale carries what 福和會 itself wrote:
//
//   zh-tw  six lines, each with bold terms — legacy/Conserve.html sets those
//          terms in <b> at 24px, in three colours (black, royalblue, darkred).
//          Only the emphasis is kept, not the colours; see `strong` below.
//   ja     the same six statements, with no emphasis anywhere in the legacy
//          markup, so none here. legacy/ConserveJP.html runs them together as
//          one paragraph; the migration split them into six and that split is
//          kept.
//   en     **none at all.** legacy/ConserveEN.html has no such list — the
//          English page carries the Barry Goldwater quotation instead, and that
//          quotation is VALUE_QUOTE below. Writing six English bullets into
//          VALUE_POINTS would be inventing copy for the organisation, the same
//          reason `Slogan.values` is absent in English. The draft translation
//          for the home page is kept apart, in VALUE_POINTS_EN_DRAFT.
import type { Locale } from './locale';

/**
 * One run of a bullet: plain text, or a term the organisation set in bold.
 *
 * `strong` renders as `<strong>`, not as a colour class. The legacy page gives
 * its bold terms three colours and the colour carries no meaning the page ever
 * explains — 穩健 is black, 個人權利 is royalblue, 激進 is darkred — so the
 * emphasis is kept and the colour is not.
 */
export type ValueRun = string | { readonly strong: string };

/** One bullet, in reading order. A line with no emphasis is a single string. */
export type ValuePoint = readonly ValueRun[];

/**
 * The bullets, per locale.
 *
 * `Partial` rather than a locale whose value is `[]`: English has no such list,
 * and an empty array would read as "the list is there and happens to be empty".
 * src/components/ValuesHero.astro omits the whole `<ul>` when a locale has
 * none. Do not "complete" English here.
 */
export const VALUE_POINTS: Partial<Record<Locale, readonly ValuePoint[]>> = {
  'zh-tw': [
    ['以', { strong: '穩健' }, '的方式，', { strong: '務實' }, '的解決問題'],
    ['以可', { strong: '永續' }, '的經營思維來', { strong: '發展' }, '進步'],
    ['尊重', { strong: '個人權利' }, '，人人有', { strong: '平等機會' }],
    ['維護', { strong: '市場自由' }, '，減少', { strong: '政府干預' }],
    ['反對', { strong: '激進' }, '與', { strong: '顛覆' }],
    ['反對', { strong: '共產主義極權專制' }],
  ],
  ja: [
    ['穏健な姿勢で、現実的に課題を解決する。'],
    ['持続可能な経営、発展の理念に基づき、着実な進歩を目指す。'],
    ['個人の権利を尊重し、すべての人に平等な機会を保障する。'],
    ['市場の自由を守り、政府の過度な介入を抑制する。'],
    ['急進的、破壊的な行動に反する。'],
    ['共産主義による全体主義的、専制的支配に反する。'],
  ],
};

/**
 * The six bullets in English, for the table with the six points
 * (ValueTable.astro): the home hero and the first tab of 保守價值.
 *
 * This is a translation of the TW Mandarin bullets above. It is not the organisation's own wording, and it waits for the
 * organisation's review (docs/open-questions.md, Q7). Nothing on the page
 * marks it as a draft; this comment and that question are the record.
 *
 * It is not in VALUE_POINTS on purpose: VALUE_POINTS holds only what 福和會
 * itself wrote, and the 保守價值 page's English hero keeps the quotation under the table.
 * When the organisation approves or replaces this text, decide then where it
 * belongs.
 */
export const VALUE_POINTS_EN_DRAFT: readonly ValuePoint[] = [
  ['Solve problems in a steady and practical way'],
  ['Pursue progress with a sustainable, long-term mindset'],
  ['Respect individual rights; equal opportunity for everyone'],
  ['Defend free markets; reduce government intervention'],
  ['Oppose radicalism and subversion'],
  ['Oppose communist totalitarian dictatorship'],
];

/** A quotation, with the page it is quoted from. */
export interface ValueQuote {
  /** The words, as one paragraph. */
  text: string;
  /** The attribution under the quotation, and the page it links to. */
  source: { label: string; href: string };
}

/**
 * The quotation the hero shows where a locale has no bullets.
 *
 * English only, and English has nothing else: `legacy/ConserveEN.html` puts the
 * Barry Goldwater passage where the Chinese and Japanese pages put their six
 * statements, under the same heading. It was the whole prose of
 * `src/content/pages/conservative-values/en.md` until 2026-09-24; the owner
 * moved it into the hero so that all three languages carry a block of similar
 * weight there, and so the English hero is not the slogan alone.
 *
 * It is here rather than in the Markdown for the same reason the bullets are:
 * the hero composes the page in a fixed order around it, and a link this site
 * opens off-site needs its new-tab and ↗ treatment, which Markdown cannot give.
 *
 * `text` opens with a real ellipsis character, as the legacy page does — the
 * passage starts mid-sentence.
 *
 * Do not add a Chinese or Japanese quotation to match. Neither legacy page has
 * one, and translating this one would be putting an English author's words into
 * 福和會's other two voices.
 */
export const VALUE_QUOTE: Partial<Record<Locale, ValueQuote>> = {
  en: {
    text:
      '…conservatives desire a nation whose goal is not just security, or prosperity, ' +
      'or peace at any price, but a nation determined to provide for each citizen a ' +
      'maximum of freedom of choice and to require from each citizen the acceptance of ' +
      'the proud obligations of freedom; a nation not afraid of victory, a nation ' +
      'strong in its moral belief, equal to any sacrifice required for the maintenance ' +
      'of freedom.',
    source: {
      label: 'Barry Goldwater on Conservatism',
      href:
        'https://www.britannica.com/topic/' +
        'Barry-Goldwater-on-conservatism-1989999/Conservative-principles',
    },
  },
};
