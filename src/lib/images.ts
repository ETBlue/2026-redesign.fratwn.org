// src/lib/images.ts
import type { ImageMetadata } from 'astro';

// One glob for the entire site. It matches every extension present in
// src/images/, not just .jpg — event 20221225's hero is a .png, and a narrower
// pattern would make that event fail the build for no good reason.
const images = import.meta.glob<{ default: ImageMetadata }>(
  '../images/*.{jpg,jpeg,png}',
);

export async function loadImage(file: string): Promise<ImageMetadata> {
  const loader = images[`../images/${file}`];
  if (!loader) {
    throw new Error(
      `Image "${file}" is referenced by an event but is not present in src/images/. ` +
        `Run \`npm run images\`, or correct the filename in that event's event.yaml.`,
    );
  }
  return (await loader()).default;
}
