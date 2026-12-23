// src/lib/person-prose.ts
// The lines of one person's text file (src/content/people/<id>/<locale>.md).

/** The longest list a person has is 6 lines. A file with more holds text of another block. */
export const PERSON_LINE_LIMIT = 8;

/** The list lines under the front matter. */
export function personLines(markdown: string): string[] {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n?/, '');
  return body.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
}
