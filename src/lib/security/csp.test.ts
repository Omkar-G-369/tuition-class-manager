import { describe, expect, it } from 'vitest';
import { buildCsp } from './security/csp';

const nonce = Buffer.from('3f2a9c1e-77d0-4b1e-9a55-0c6d1f0e2b11').toString('base64');
const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(name + ' ')) ?? '';

describe('buildCsp (production)', () => {
  const csp = buildCsp({ nonce, isDev: false, supabaseOrigin: 'https://abcd.supabase.co' });

  it('allows scripts only with the nonce and never inline or eval', () => {
    const s = directive(csp, 'script-src');
    expect(s).toContain(`'nonce-${nonce}'`);
    expect(s).not.toContain('unsafe-inline');
    expect(s).not.toContain('unsafe-eval');
  });
  it('allows styles only from us or with the nonce', () => {
    const s = directive(csp, 'style-src');
    expect(s).toContain(`'nonce-${nonce}'`);
    expect(s).not.toContain('unsafe-inline');
  });
  it('lets the page talk only to itself and Supabase', () => {
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://abcd.supabase.co");
  });
  it('blocks framing, plugins and a changed base URL', () => {
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(directive(csp, 'base-uri')).toBe("base-uri 'self'");
    expect(directive(csp, 'form-action')).toBe("form-action 'self'");
  });
  it('upgrades insecure requests', () => {
    expect(csp).toContain('upgrade-insecure-requests');
  });
  it('does not allow any other website by name', () => {
    expect(csp).not.toContain('*');
    expect(csp.match(/https?:\/\/[^\s;]+/g)).toEqual(['https://abcd.supabase.co']);
  });
});

describe('buildCsp (development)', () => {
  const csp = buildCsp({ nonce, isDev: true, supabaseOrigin: 'http://127.0.0.1:54321' });
  it('allows eval for the React error overlay and inline styles, nothing more', () => {
    expect(directive(csp, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(csp, 'script-src')).not.toContain('unsafe-inline');
    expect(directive(csp, 'style-src')).toContain("'unsafe-inline'");
  });
  it('does not force https on localhost', () => {
    expect(csp).not.toContain('upgrade-insecure-requests');
  });
});

describe('buildCsp input checks', () => {
  it('rejects a bad nonce', () => {
    for (const bad of ['', 'short', "abc'; script-src *", 'a b c d e f g h i j k l m n o p']) {
      expect(() => buildCsp({ nonce: bad, isDev: false })).toThrow();
    }
  });
  it('rejects an origin that could inject extra directives', () => {
    for (const bad of ['https://a.com; script-src *', 'javascript:alert(1)', 'https://a.com/path', "https://a.com'", 'a.com']) {
      expect(() => buildCsp({ nonce, isDev: false, supabaseOrigin: bad })).toThrow();
    }
  });
  it('works without a Supabase origin', () => {
    expect(directive(buildCsp({ nonce, isDev: false }), 'connect-src')).toBe("connect-src 'self'");
  });
});
