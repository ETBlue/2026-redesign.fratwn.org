// /name-mark-en.svg: the English name in blackletter as one cached file
// (NAME_MARK_EN in src/lib/brand.ts). The footer of English pages points to it.
import type { APIRoute } from 'astro';
import { nameMarkFile } from '../lib/brand';

export const GET: APIRoute = () =>
  new Response(nameMarkFile('en'), { headers: { 'content-type': 'image/svg+xml' } });
