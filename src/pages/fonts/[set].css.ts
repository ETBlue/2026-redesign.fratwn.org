// TEMPORARY, with src/lib/type.ts: /fonts/latin.css, /fonts/tc.css, /fonts/jp.css.
// The @font-face rules of the serif type trial. A page links them only when the serif is on.
import type { APIRoute } from 'astro';
import { SERIF_SETS, type SerifSet } from '../../lib/type';
import { serifCss } from '../../lib/type-fonts';

export const getStaticPaths = () => SERIF_SETS.map((set) => ({ params: { set } }));

export const GET: APIRoute = ({ params }) => new Response(
  serifCss(params.set as SerifSet, import.meta.env.BASE_URL.replace(/\/$/, '')),
  { headers: { 'content-type': 'text/css; charset=utf-8' } },
);
