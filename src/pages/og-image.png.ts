// src/pages/og-image.png.ts
//
// The picture a shared link shows when the page has no photo of its own. Made from the registered logo; see src/lib/brand-images.ts.
import type { APIRoute } from 'astro';
import { shareImagePng } from '../lib/brand-images';

export const GET: APIRoute = async () =>
  new Response(new Uint8Array(await shareImagePng()), { headers: { 'Content-Type': 'image/png' } });
