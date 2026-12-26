import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from './env';

// Fake keys are built at run time so no real or key-shaped text sits in the repository.
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const fakeJwt = (role: string) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role })}.${'x'.repeat(20)}`;
const publishable = 'sb_publishable_' + 'a'.repeat(24);

const good = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
};
const message = (raw: object): string => {
  try {
    parsePublicEnv(raw);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};

describe('parsePublicEnv', () => {
  it('accepts local values', () => {
    expect(parsePublicEnv(good)).toEqual({
      supabaseUrl: 'http://127.0.0.1:54321',
      supabasePublishableKey: publishable,
      siteOrigin: 'http://localhost:3000',
    });
  });

  it('accepts production values and strips a trailing slash', () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'https://abcd.supabase.co/',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fakeJwt('anon'),
      NEXT_PUBLIC_SITE_URL: 'https://classpro.vercel.app/',
    });
    expect(env.siteOrigin).toBe('https://classpro.vercel.app');
    expect(env.supabaseUrl).toBe('https://abcd.supabase.co');
  });

  it('rejects a service-role JWT and does not echo it', () => {
    const key = fakeJwt('service_role');
    const msg = message({ ...good, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key });
    expect(msg).toContain('service-role');
    expect(msg).not.toContain(key);
  });

  it('rejects a secret key and does not echo it', () => {
    const key = 'sb_secret_' + 'b'.repeat(24);
    const msg = message({ ...good, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key });
    expect(msg).toContain('secret key');
    expect(msg).not.toContain(key);
  });

  it('rejects unknown or malformed keys and missing values', () => {
    expect(message({ ...good, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'hello' })).toContain('not a publishable key');
    expect(message({ ...good, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fakeJwt('authenticated') })).toContain('not a publishable key');
    expect(message({ ...good, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' })).toContain('not set');
    expect(message({ ...good, NEXT_PUBLIC_SITE_URL: undefined })).toContain('NEXT_PUBLIC_SITE_URL is not set');
    expect(message({ ...good, NEXT_PUBLIC_SUPABASE_URL: undefined })).toContain('NEXT_PUBLIC_SUPABASE_URL is not set');
  });

  it('requires https except on localhost', () => {
    expect(message({ ...good, NEXT_PUBLIC_SITE_URL: 'http://classpro.example' })).toContain('https');
    expect(message({ ...good, NEXT_PUBLIC_SUPABASE_URL: 'http://abcd.supabase.co' })).toContain('https');
  });

  it('rejects paths, queries, hashes, credentials and other schemes', () => {
    for (const bad of [
      'https://classpro.example/app',
      'https://classpro.example/?x=1',
      'https://classpro.example/#x',
      'https://user:pw@classpro.example',
      'javascript:alert(1)',
      'ftp://classpro.example',
      'not a url',
    ]) {
      expect(message({ ...good, NEXT_PUBLIC_SITE_URL: bad })).not.toBe('');
    }
  });
});
