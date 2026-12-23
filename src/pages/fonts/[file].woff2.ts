// TEMPORARY, with src/lib/type.ts: the font files of the serif type trial,
// copied from the @fontsource packages into the site, so no page asks
// another host for a font.
import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { serifFontFiles } from '../../lib/type-fonts';

export const getStaticPaths = () => serifFontFiles().map(({ name, path }) => ({ params: { file: name }, props: { path } }));

export const GET: APIRoute = ({ props }) => new Response(
  readFileSync(props.path as string),
  { headers: { 'content-type': 'font/woff2' } },
);
