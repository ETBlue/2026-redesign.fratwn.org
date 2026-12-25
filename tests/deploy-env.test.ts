import { describe, it, expect } from 'vitest';
import { basePath, basePrefix, isCloudflare, noIndex, siteUrl } from '../src/lib/deploy-env.mjs';

describe('deploy-env', () => {
  it('gives the GitHub Pages test address when nothing is set', () => {
    expect(siteUrl({})).toBe('https://etblue.github.io');
    expect(basePath({})).toBe('/2026-redesign.fratwn.org');
    expect(basePrefix({})).toBe('/2026-redesign.fratwn.org');
    expect(noIndex({})).toBe(false);
    expect(isCloudflare({})).toBe(false);
  });
  it('treats an empty variable as not set', () => {
    // GitHub Actions passes an unset repository variable as an empty string.
    expect(siteUrl({ SITE_URL: '' })).toBe('https://etblue.github.io');
    expect(basePath({ BASE_PATH: ' ' })).toBe('/2026-redesign.fratwn.org');
  });
  it('reads a root deploy', () => {
    const env = { SITE_URL: 'https://example.test/', BASE_PATH: '/' };
    expect(siteUrl(env)).toBe('https://example.test');
    expect(basePath(env)).toBe('/');
    expect(basePrefix(env)).toBe('');
  });
  it('accepts a base path with or without slashes', () => {
    for (const BASE_PATH of ['sub', '/sub', 'sub/', '/sub/']) {
      expect(basePath({ BASE_PATH })).toBe('/sub');
      expect(basePrefix({ BASE_PATH })).toBe('/sub');
    }
  });
  it('refuses a SITE_URL that carries a path', () => {
    expect(() => siteUrl({ SITE_URL: 'https://example.test/sub' })).toThrow(/BASE_PATH/);
  });
  it('reads the two switches', () => {
    expect(noIndex({ SITE_NOINDEX: '1' })).toBe(true);
    expect(noIndex({ SITE_NOINDEX: 'true' })).toBe(true);
    expect(noIndex({ SITE_NOINDEX: '0' })).toBe(false);
    expect(isCloudflare({ DEPLOY_TARGET: 'cloudflare' })).toBe(true);
    expect(isCloudflare({ DEPLOY_TARGET: 'github' })).toBe(false);
  });
});
