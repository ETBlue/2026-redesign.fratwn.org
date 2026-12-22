// The mark: a serif F (for FRA) in a Seal red square, drawn as paths so it
// looks the same with any font. The F has a thick stem, thin arms that end in
// wedge beaks, and bracketed serifs, to sit with the Noto Serif TC masthead.
// A thin inner rule makes it read as a printed seal. Below 28 px the rule is
// left out, because it would blur.
export const RED = '#C81E1E';
export const F_PATH = 'M8.2 7.4H23.7L24 13.6H23.2C22.7 11.2 21.5 9.5 19 9.4H16.9V14.9H17.7C19.1 14.9 19.8 14 20.1 12.3H20.9V19.5H20.1C19.8 17.8 19.1 16.9 17.7 16.9H16.9V21.4C16.9 22.9 17.5 23.5 19 23.6L20.1 23.7V24.6H8.2V23.7L9.1 23.6C10.5 23.5 11.1 22.9 11.1 21.4V10.6C11.1 9.1 10.5 8.5 9.1 8.4L8.2 8.3Z';
export function markInner(size = 32) {
  const rule = size >= 28 ? '<rect x="2.75" y="2.75" width="26.5" height="26.5" fill="none" stroke="#fff" stroke-width=".9"/>' : '';
  // Without the rule the letter is drawn larger, so it holds at 16 px.
  const f = `<path d="${F_PATH}" fill="#fff" transform="translate(16 16) scale(${size >= 28 ? 1.08 : 1.22}) translate(-16.1 -16)"/>`;
  return `<rect width="32" height="32" fill="${RED}"/>${rule}${f}`;
}
export const markSvg = (size = 32) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">${markInner(size)}</svg>`;
