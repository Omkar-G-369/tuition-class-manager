// Open-redirect protection. The "next" value comes from the URL, so it is untrusted.
// Rule: only an exact match against this allowlist is ever used. Everything else becomes DEFAULT_NEXT.
// Add new screens here deliberately. Never accept a prefix, a pattern or a full URL.

export const DEFAULT_NEXT = '/app';

const ALLOWED_PATHS: ReadonlySet<string> = new Set([
  '/app',
  '/app/profile',
  '/app/new-class',
  '/app/attendance',
  '/app/fees',
  '/app/homework',
  '/app/more',
  '/app/team',
  '/join/accept',
]);

// Letters, digits, slash, hyphen, underscore only. No %, ., ?, #, \, :, spaces or control characters,
// so encoded tricks (%2f, %5c), dot segments (..), schemes (javascript:) and queries cannot get through.
const SAFE_CHARS = /^[A-Za-z0-9/_-]+$/;
const MAX_LENGTH = 100;

/** Returns an allowlisted relative path, or DEFAULT_NEXT. Never throws. */
export function safeNextPath(input: unknown): string {
  if (typeof input !== 'string') return DEFAULT_NEXT;
  if (input.length === 0 || input.length > MAX_LENGTH) return DEFAULT_NEXT;
  if (!SAFE_CHARS.test(input)) return DEFAULT_NEXT;
  if (!input.startsWith('/') || input.startsWith('//')) return DEFAULT_NEXT;

  const normalised = input.length > 1 && input.endsWith('/') ? input.slice(0, -1) : input;
  return ALLOWED_PATHS.has(normalised) ? normalised : DEFAULT_NEXT;
}

/**
 * Absolute URL for a redirect. The origin always comes from configuration (NEXT_PUBLIC_SITE_URL),
 * never from the request's Host or X-Forwarded-Host headers, which an attacker can influence.
 */
export function redirectTarget(siteOrigin: string, next: unknown): string {
  const origin = new URL(siteOrigin).origin;
  const target = new URL(safeNextPath(next), origin);
  if (target.origin !== origin) throw new Error('redirect origin mismatch'); // belt and braces
  return target.toString();
}

/** The URL Google/Supabase sends the browser back to after sign-in. */
export function authCallbackUrl(siteOrigin: string, next: unknown): string {
  const origin = new URL(siteOrigin).origin;
  return `${origin}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`;
}
