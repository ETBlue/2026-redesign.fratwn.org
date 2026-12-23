// /name-mark.svg: the name 福和會 in 魏碑體 as one cached file (src/lib/brand.ts).
// The header and the footer of every page point to its symbol with <use>, so
// a page carries about 200 bytes for the name, not 7 KB of outlines. The
// symbol has no fill of its own: it takes the colour of the <svg> that uses it.
import type { APIRoute } from 'astro';
import { nameMarkFile } from '../lib/brand';

export const GET: APIRoute = () =>
  new Response(nameMarkFile('zh'), { headers: { 'content-type': 'image/svg+xml' } });
