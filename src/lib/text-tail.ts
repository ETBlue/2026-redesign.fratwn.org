// src/lib/text-tail.ts
//
// Two small rules for printing a title or a sentence that ends in the ↗ of an
// off-site link.

/**
 * The text split so its last `n` characters can sit in one no-wrap span with
 * the ↗. Without it the arrow can wrap onto a line of its own. Counts code
 * points, so a character outside the BMP is never cut in half.
 */
export function splitTail(text: string, n = 2): { head: string; tail: string } {
  const chars = [...text];
  if (chars.length <= n) return { head: '', tail: text };
  return { head: chars.slice(0, -n).join(''), tail: chars.slice(-n).join('') };
}

/**
 * A 保守觀點 title with its series mark taken off the front: almost every
 * title starts with 【福和觀點】, and in a list of them it says nothing. The
 * mark is returned too, so the page can keep it for screen readers.
 */
export function splitSeriesMark(title: string): { mark: string; rest: string } {
  const m = title.match(/^(【[^】]{1,12}】)\s*(.+)$/s);
  return m ? { mark: m[1], rest: m[2] } : { mark: '', rest: title };
}
