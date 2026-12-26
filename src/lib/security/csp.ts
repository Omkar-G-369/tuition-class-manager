// Builds the Content-Security-Policy header. The browser refuses to run or load anything not listed here,
// which is the main protection against cross-site scripting (an attacker injecting their own script).
// A fresh random nonce is made for every request (see src/proxy.ts); only scripts carrying it may run.

const ORIGIN = /^https?:\/\/[A-Za-z0-9.\-:[\]]+$/;

export type CspOptions = {
  nonce: string;
  isDev: boolean;
  /** e.g. "http://127.0.0.1:54321" or "https://abcd.supabase.co": the only outside server the page may talk to. */
  supabaseOrigin?: string;
};

export function buildCsp({ nonce, isDev, supabaseOrigin }: CspOptions): string {
  if (!/^[A-Za-z0-9+/=]{16,}$/.test(nonce)) throw new Error('invalid nonce');
  if (supabaseOrigin !== undefined && !ORIGIN.test(supabaseOrigin)) throw new Error('invalid origin');

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // 'strict-dynamic' lets a nonced script load its own helper scripts. Dev needs eval for React's error overlay.
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])],
    'style-src': isDev ? ["'self'", "'unsafe-inline'"] : ["'self'", `'nonce-${nonce}'`],
    'img-src': ["'self'", 'blob:', 'data:'],
    'font-src': ["'self'"], // fonts are downloaded at build time and served by us, never fetched from Google by the visitor
    'connect-src': ["'self'", ...(supabaseOrigin ? [supabaseOrigin] : [])],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };

  const parts = Object.entries(directives).map(([name, values]) => `${name} ${values.join(' ')}`);
  // On http://localhost this would break the app, so only in production.
  if (!isDev) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}
