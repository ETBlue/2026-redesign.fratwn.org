// integrations/display-text.mjs
// Which text on a built page is display text, and which font file it needs.
//
// Display text is set in the web serif (--display in src/styles/tokens.css):
// the slogan, titles, headings, event titles, the six value points,
// quotations, large numerals. Everything else uses fonts of the reader's
// device. The rules below repeat the display rules of src/styles/base.css;
// tests/display-fonts.test.ts checks that the two lists agree.
import { Parser } from 'htmlparser2';

/** Class → weight. An element with one of these classes is display text. */
export const DISPLAY_CLASSES = {
  'block-title': 400, 'page-title': 400, 'dn-lead-date': 400, 'dn-month-name': 400, 'day-area-heading': 400, 'ally-name': 400,
  'hero-title': 400, 'card-date-day': 400, 'slogan-headline': 400, 'home-points': 400,
  'about-mission': 400, 'about-points': 400, 'nf-code': 400, 'tl-year-num': 400, 'tl-lead': 400, 'roster-group-title': 400, 'pub-title': 700,
  'home-work-title': 700, 'ally-title': 700, 'card-title': 700, 'cta-headline': 700, 'person-name': 700,
};
/** [ancestor class, tags, weight]: a tag inside an element with that class is display text. */
export const DISPLAY_INSIDE = [
  ['event', ['h1'], 400], ['home-mission', ['p'], 400], ['values-quote', ['p'], 400],
  ['event-body', ['h2', 'h3', 'h4'], 700],
];
/** Reading text inside display text: it keeps the sans. */
export const NOT_DISPLAY = ['person-dates'];
/** Display text that is italic. */
const ITALIC_INSIDE = 'values-quote';
/** Inside this class <strong> keeps the weight of the text around it. */
const NO_BOLD_INSIDE = ['home-points', 'about-points'];
const WATCHED = new Set([...DISPLAY_INSIDE.map((r) => r[0]), ...NO_BOLD_INSIDE]);
const SKIP = new Set(['script', 'style', 'svg', 'template']);

/** The font families, in the order a language tries them. Each has two weights; Latin also an italic. */
export const STACKS = { zh: ['tc', 'jp'], ja: ['jp', 'tc'], en: ['latin', 'tc', 'jp'] };
const langOf = (value) => (/^zh\b/i.test(value) ? 'zh' : /^ja\b/i.test(value) ? 'ja' : /^en\b/i.test(value) ? 'en' : null);

/**
 * The display characters of one HTML page, as a map from a face key
 * (`<lang>-<weight>` or `<lang>-<weight>i`) to a Set of code points.
 * The key holds the language, not yet the family: the caller picks the
 * family, because that needs each font's coverage (see facesFor).
 */
export function displayChars(html) {
  const out = new Map();
  const stack = [{ lang: 'zh', weight: 0, italic: false, inside: new Set(), skip: false }];
  const parser = new Parser({
    onopentag(tag, attrs) {
      const top = stack[stack.length - 1];
      const classes = attrs.class ? attrs.class.split(/\s+/) : [];
      const cur = { lang: langOf(attrs.lang ?? '') ?? top.lang, weight: top.weight, italic: top.italic, inside: top.inside, skip: top.skip || SKIP.has(tag) };
      for (const c of classes) if (c in DISPLAY_CLASSES) cur.weight = DISPLAY_CLASSES[c];
      if (classes.some((c) => NOT_DISPLAY.includes(c))) cur.weight = 0;
      for (const [cls, tags, weight] of DISPLAY_INSIDE) {
        if (top.inside.has(cls) && tags.includes(tag)) { cur.weight = weight; if (cls === ITALIC_INSIDE) cur.italic = true; }
      }
      if (cur.weight) {
        if ((tag === 'strong' || tag === 'b') && !NO_BOLD_INSIDE.some((c) => cur.inside.has(c))) cur.weight = 700;
        if (tag === 'em' || tag === 'i' || tag === 'cite') cur.italic = true;
      }
      const watched = classes.filter((c) => WATCHED.has(c));
      if (watched.length) cur.inside = new Set([...top.inside, ...watched]);
      stack.push(cur);
    },
    ontext(text) {
      const top = stack[stack.length - 1];
      if (!top.weight || top.skip) return;
      const key = `${top.lang}-${top.weight}${top.italic ? 'i' : ''}`;
      let set = out.get(key);
      if (!set) out.set(key, (set = new Set()));
      // A line break or a tab in the source is drawn as a space.
      for (const ch of text) { const cp = ch.codePointAt(0); set.add(cp < 0x20 ? 0x20 : cp); }
    },
    onclosetag() { if (stack.length > 1) stack.pop(); },
  }, { decodeEntities: true });
  parser.write(html);
  parser.end();
  return out;
}

/**
 * Turns `<lang>-<weight>[i]` sets into `<family>-<weight>[i]` sets: each
 * character goes to the first family of the language's stack that holds it.
 * `covers(family, codePoint)` says whether a family holds a character.
 * Only Latin has a real italic; an italic CJK character uses the upright
 * file, and the browser slants it. Returns { faces, missing }.
 */
export function facesFor(chars, covers) {
  const faces = new Map();
  const missing = new Set();
  for (const [key, set] of chars) {
    const [lang, style] = key.split('-');
    for (const cp of set) {
      const family = STACKS[lang].find((f) => covers(f, cp));
      if (!family) { missing.add(cp); continue; }
      const face = `${family}-${family === 'latin' ? style : style.replace('i', '')}`;
      let s = faces.get(face);
      if (!s) faces.set(face, (s = new Set()));
      s.add(cp);
    }
  }
  return { faces, missing };
}

/** Code points as a CSS unicode-range value: `U+4e00-4e02,U+4e2d`. */
export function unicodeRange(codePoints) {
  const list = [...codePoints].sort((a, b) => a - b);
  const parts = [];
  for (let i = 0; i < list.length; i++) {
    let j = i;
    while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++;
    parts.push(j > i ? `U+${list[i].toString(16)}-${list[j].toString(16)}` : `U+${list[i].toString(16)}`);
    i = j;
  }
  return parts.join(',');
}

/** The code points of a unicode-range value. */
export function parseUnicodeRange(value) {
  const out = new Set();
  for (const part of value.split(',')) {
    const m = part.trim().match(/^U\+([0-9a-f]+)(?:-([0-9a-f]+))?$/i);
    if (!m) continue;
    for (let cp = parseInt(m[1], 16); cp <= parseInt(m[2] ?? m[1], 16); cp++) out.add(cp);
  }
  return out;
}
