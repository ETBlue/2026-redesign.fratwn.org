// src/lib/prose-split.ts
//
// Cut one rendered Markdown file in two at a named heading.
//
// 左右大測驗 needs it. Owner decision 31 puts the page's opening — its title, the
// introduction, and the whole 什麼是左膠? section — in the hero above the tab
// strip, and leaves the quiz itself below the strip. Those are two halves of one
// file, `src/content/pages/left-or-right/zh-tw.md`, and the cut is at its
// `## 測驗開始` heading.
//
// **The file is not split on disk.** One file is what the writer edits, what the
// coverage report counts as one `page-prose` item, and what the ja and en pages
// fall back to. Two files would have to be kept in step by hand.
//
// **The cut cannot fail quietly.** If `## 測驗開始` is deleted or renamed, the
// half-and-half cut has no place to happen. The wrong answers are: put
// everything in the hero, or put everything below the strip. Both build a page
// that looks plausible and is wrong, and nobody would notice for months. So
// splitAtHeading() throws instead, and the build stops with the file name, the
// heading it wanted, and the headings the file actually has.
//
// The cut is made on the rendered HTML, not on the Markdown source, because the
// HTML is what both halves are printed from. It is found by the heading's own
// generated `id`, which comes from the same render — so it cannot drift from the
// markup the way a hand-written string would.

/**
 * One heading of a rendered Markdown file, as `render()` reports it. Declared
 * here rather than imported from `astro` so this module loads in a plain Node
 * test with no Astro runtime, the way src/lib/slugs.ts does.
 */
export interface ProseHeading {
  depth: number;
  slug: string;
  text: string;
}

/** The two halves: everything before the heading, and the heading plus the rest. */
export interface ProseHalves {
  above: string;
  below: string;
}

/**
 * The heading 左右大測驗 is cut at. The quiz starts here.
 *
 * Kept next to the function rather than in the route, so the error message and
 * the value cannot disagree.
 */
export const QUIZ_SPLIT_HEADING = '測驗開始';

/**
 * `html` split in two at the heading whose text is `text`.
 *
 * @param headings The `headings` of the same `render()` call that produced `html`.
 * @param source   The Markdown file, for the error message.
 * @throws If no heading has that text, or if its id is not in `html`.
 */
export function splitAtHeading(
  html: string,
  headings: readonly ProseHeading[],
  text: string,
  source: string,
): ProseHalves {
  const found = headings.filter((h) => h.text.trim() === text);
  const listing =
    headings.length === 0
      ? '(the file has no headings at all)'
      : headings.map((h) => `${'#'.repeat(h.depth)} ${h.text}`).join(' | ');

  if (found.length === 0) {
    throw new Error(
      `${source} has no heading "${text}", so it cannot be split there.\n` +
        `That heading is where the page divides: everything above it is the hero, ` +
        `everything from it down is the page's main content (owner decision 31).\n` +
        `Either restore the heading, or change QUIZ_SPLIT_HEADING in ` +
        `src/lib/prose-split.ts to its new wording.\n` +
        `Headings in the file: ${listing}`,
    );
  }

  if (found.length > 1) {
    throw new Error(
      `${source} has ${found.length} headings reading "${text}", so the split point ` +
        `is ambiguous. Leave exactly one.\nHeadings in the file: ${listing}`,
    );
  }

  const heading = found[0];
  const marker = `<h${heading.depth} id="${heading.slug}"`;
  const at = html.indexOf(marker);
  if (at === -1) {
    throw new Error(
      `${source}: the heading "${text}" is in the file but its rendered markup ` +
        `(${marker}…) is not in the rendered HTML, so the split point cannot be found. ` +
        `The Markdown renderer's heading ids have changed shape; ` +
        `update splitAtHeading() in src/lib/prose-split.ts.`,
    );
  }

  return { above: html.slice(0, at), below: html.slice(at) };
}
