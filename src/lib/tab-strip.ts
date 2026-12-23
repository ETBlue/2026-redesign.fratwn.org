// src/lib/tab-strip.ts
//
// The shape a tab strip is built from, so that 關於本會 and 保守價值 can share
// one component (src/components/TabStrip.astro) instead of keeping a copy each.
//
// Two sections have a strip of sub-page links. It stands in the light strip
// under the header, where a deeper page has its breadcrumb:
//
//   關於本會   src/lib/about-tabs.ts    關於本會 / 大事紀 / 福和會成員 / 出版品
//   保守價值   src/lib/values-tabs.ts   保守價值 / 左右大測驗 / 十分鐘知天下
//
// Each file owns its own table. This file owns only the shape and the checks
// that both tables must pass, which tests/tab-strip.test.ts runs over both.
import type { Locale } from './locale';

export interface TabTable<Tab extends string = string> {
  /** The tabs, in the order they are shown. */
  readonly tabs: readonly Tab[];
  /** Path under the locale root, always with its trailing slash. */
  readonly path: Readonly<Record<Tab, string>>;
  /** The visible label, per locale. */
  readonly label: Readonly<Record<Tab, Record<Locale, string>>>;
  /**
   * The accessible name of the strip itself, so a screen reader announces
   * "關於本會 navigation" rather than just "navigation".
   */
  readonly sectionLabel: Readonly<Record<Locale, string>>;
}
