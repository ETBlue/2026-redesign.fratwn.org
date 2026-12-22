// src/pages/favicon.png.ts
//
// The browser tab icon. Made from the registered logo; see src/lib/brand-images.ts.
import type { APIRoute } from 'astro';
import { iconPng } from '../lib/brand-images';

export const GET: APIRoute = async () =>
  new Response(new Uint8Array(await iconPng(96)), { headers: { 'Content-Type': 'image/png' } });
