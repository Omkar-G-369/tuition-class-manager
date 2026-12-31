import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from './app/manifest';
import { config } from './proxy';

const root = process.cwd();

describe('installable app (PWA)', () => {
  const m = manifest();

  it('starts inside the signed-in area', () => {
    expect(m.start_url).toBe('/app');
    expect(m.display).toBe('standalone');
  });

  it('every icon in the manifest exists on disk', () => {
    for (const icon of m.icons ?? []) {
      expect(existsSync(join(root, 'public', icon.src)), icon.src).toBe(true);
    }
  });

  it('has the sizes Android needs for installing', () => {
    const sizes = (m.icons ?? []).map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect((m.icons ?? []).some((i) => i.purpose === 'maskable')).toBe(true);
  });
});

describe('service worker safety', () => {
  const source = readFileSync(join(root, 'public', 'sw.js'), 'utf8')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n'); // ignore comments, they may mention these words

  it('never intercepts requests (no fetch handler)', () => {
    expect(source).not.toMatch(/addEventListener\(\s*['"]fetch['"]/);
    expect(source).not.toMatch(/onfetch/);
  });

  it('never uses a cache', () => {
    expect(source).not.toMatch(/\bcaches\b/);
    expect(source).not.toMatch(/\bCache\b/);
  });
});

describe('proxy matcher', () => {
  const source = (config.matcher[0] as { source: string }).source;
  const runs = (path: string) => new RegExp(`^${source}$`).test(path);

  it('skips the public install files (they must load before sign-in, and have no secrets)', () => {
    expect(runs('/sw.js')).toBe(false);
    expect(runs('/manifest.webmanifest')).toBe(false);
    expect(runs('/icons/icon-192.png')).toBe(false);
    expect(runs('/icons/apple-touch-icon.png')).toBe(false);
  });

  it('still runs for every page, so signed-out visitors are sent to /login', () => {
    for (const p of ['/', '/login', '/app', '/app/students', '/app/attendance/x/y', '/join', '/privacy']) {
      expect(runs(p), p).toBe(true);
    }
  });
});
