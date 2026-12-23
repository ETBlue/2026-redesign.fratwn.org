// src/lib/year-row.ts
// The active year of the row of years on 大事紀. The page is one long list,
// so the active year is the one whose entries are under the row of years.

/**
 * The index of the active year.
 *
 * `tops` are the tops of the year sections in page order (the newest year
 * first), measured from the top of the window. `line` is where a section
 * starts to count: just under the row of years. `atEnd` says the page is
 * scrolled to its end.
 *
 * - The last section whose top has reached the line is active.
 * - Before the first section reaches the line, the first one is active.
 * - At the end of the page the last one is active, even if its section is
 *   too short to reach the line.
 */
export function activeIndex(tops: readonly number[], line: number, atEnd: boolean): number {
  if (tops.length === 0) return -1;
  if (atEnd) return tops.length - 1;
  let active = 0;
  tops.forEach((top, i) => { if (top <= line) active = i; });
  return active;
}
