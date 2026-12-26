// Public environment variables (the only ones the browser may see).
// parsePublicEnv is pure so it can be tested. getPublicEnv reads process.env with STATIC property
// names, which is required for Next.js to inline NEXT_PUBLIC_ values into the browser bundle.
//
// Guard: refuses a service-role or secret key, because a mistake here would hand every
// class's data to anyone who opens the browser developer tools.

export type PublicEnv = {
  supabaseUrl: string;
  supabasePublishableKey: string;
  siteOrigin: string;
};
export type RawPublicEnv = {
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  NEXT_PUBLIC_SITE_URL?: string;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** http(s) origin only: no path, query, hash or credentials. https required except on localhost. */
function parseOrigin(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} is not set`);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} is not a valid URL`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error(`${name} must be http(s)`);
  if (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname)) throw new Error(`${name} must use https`);
  if (url.username || url.password) throw new Error(`${name} must not contain credentials`);
  if ((url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) {
    throw new Error(`${name} must be an origin only (no path, query or hash)`);
  }
  return url.origin;
}

function jwtRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: unknown };
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

/** Only a publishable key (sb_publishable_...) or a legacy anon JWT is accepted. Error messages never echo the key. */
function parsePublishableKey(value: string | undefined): string {
  const key = value?.trim();
  if (!key) throw new Error('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set');
  if (key.startsWith('sb_secret_')) throw new Error('a secret key was supplied where a publishable key is required');
  if (key.startsWith('sb_publishable_')) return key;
  const role = jwtRole(key);
  if (role === 'anon') return key;
  if (role === 'service_role') throw new Error('a service-role key was supplied where a publishable key is required');
  throw new Error('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not a publishable key');
}

export function parsePublicEnv(raw: RawPublicEnv): PublicEnv {
  return {
    supabaseUrl: parseOrigin('NEXT_PUBLIC_SUPABASE_URL', raw.NEXT_PUBLIC_SUPABASE_URL),
    supabasePublishableKey: parsePublishableKey(raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    siteOrigin: parseOrigin('NEXT_PUBLIC_SITE_URL', raw.NEXT_PUBLIC_SITE_URL),
  };
}

export function getPublicEnv(): PublicEnv {
  return parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });
}
