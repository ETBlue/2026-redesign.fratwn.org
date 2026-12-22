// src/lib/brand.ts
//
// The logo of 福和會. It is a registered mark, so the site shows the file as it
// is: no new drawing, no new colours, no crop, no stretch. On a dark band it
// sits on a light round plate (.logo-plate in base.css), because the dark
// edge of its globe would be lost there.
//
// The file is the PNG with a clear background. The other copy,
// src/images/FRAlogo.png, has a black background and is not used.

export const LOGO = {
  /** From the repository root. */
  file: 'src/images/logo/FRAlogo.png',
  width: 628,
  height: 645,
} as const;

/** The logo's size at a given width, in whole pixels, in proportion. */
export function logoSize(width: number): { width: number; height: number } {
  return { width, height: Math.round((width * LOGO.height) / LOGO.width) };
}
