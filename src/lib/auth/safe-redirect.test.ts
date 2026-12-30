import { describe, expect, it } from 'vitest';
import { DEFAULT_NEXT, authCallbackUrl, redirectTarget, safeNextPath } from './safe-redirect';

describe('safeNextPath', () => {
  it('accepts every allowlisted path unchanged', () => {
    for (const p of ['/app', '/app/profile', '/app/new-class', '/app/attendance', '/app/fees', '/app/homework', '/app/more', '/app/team', '/join/accept']) {
      expect(safeNextPath(p)).toBe(p);
    }
  });

  it('removes a single trailing slash', () => {
    expect(safeNextPath('/app/fees/')).toBe('/app/fees');
  });

  const attacks: Array<[string, unknown]> = [
    ['absolute URL', 'https://evil.example/app'],
    ['protocol-relative', '//evil.example'],
    ['protocol-relative on an allowed path', '//app/fees'],
    ['backslash trick', '/\\evil.example'],
    ['backslash in path', '/app\\fees'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['data scheme', 'data:text/html,hi'],
    ['dot segments', '/app/../login'],
    ['encoded slash', '/app%2ffees'],
    ['encoded backslash', '/app%5cfees'],
    ['double encoding', '/app%252ffees'],
    ['query string', '/app/fees?next=https://evil.example'],
    ['hash', '/app/fees#x'],
    ['newline injection', '/app/fees\r\nSet-Cookie: x=1'],
    ['tab', '/app/\tfees'],
    ['null byte', '/app/fees\u0000'],
    ['space', '/app /fees'],
    ['unicode lookalike', '/app/ｆees'],
    ['wrong case', '/APP/fees'],
    ['prefix only', '/appx'],
    ['sub path not in the list', '/app/fees/123'],
    ['login page (no loops)', '/login'],
    ['auth callback (no loops)', '/auth/callback'],
    ['no leading slash', 'app/fees'],
    ['empty string', ''],
    ['too long', '/app/' + 'a'.repeat(500)],
    ['null', null],
    ['undefined', undefined],
    ['number', 42],
    ['array', ['/app/fees']],
    ['object', { toString: () => '/app/fees' }],
  ];
  for (const [name, value] of attacks) {
    it(`falls back to the default for: ${name}`, () => {
      expect(safeNextPath(value)).toBe(DEFAULT_NEXT);
    });
  }
});

describe('redirectTarget', () => {
  it('builds the URL on the configured origin', () => {
    expect(redirectTarget('https://classpro.example', '/app/fees')).toBe('https://classpro.example/app/fees');
  });
  it('ignores a hostile next value and uses the default', () => {
    expect(redirectTarget('https://classpro.example', 'https://evil.example/')).toBe('https://classpro.example/app');
    expect(redirectTarget('https://classpro.example', '//evil.example')).toBe('https://classpro.example/app');
  });
  it('normalises the configured origin (drops any path)', () => {
    expect(redirectTarget('http://localhost:3000/ignored', '/app/more')).toBe('http://localhost:3000/app/more');
  });
});

describe('authCallbackUrl', () => {
  it('encodes the sanitised next value', () => {
    expect(authCallbackUrl('http://localhost:3000', '/app/fees')).toBe(
      'http://localhost:3000/auth/callback?next=%2Fapp%2Ffees',
    );
  });
  it('never carries a hostile next value', () => {
    expect(authCallbackUrl('http://localhost:3000', 'https://evil.example')).toBe(
      'http://localhost:3000/auth/callback?next=%2Fapp',
    );
  });
});
