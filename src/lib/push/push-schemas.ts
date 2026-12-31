import { z } from 'zod';

// What the browser gives us when someone turns notifications on (PushSubscription.toJSON()).
// Same limits as the database checks in migration 8.

// SECURITY: our server will send an HTTP request to the "endpoint" address. If we accepted any address,
// a signed-in person could register http://internal-server/... and make OUR server call it (this attack is
// called SSRF). So only the real push services are allowed. This check runs when saving AND again right before
// sending, because someone can also call the database function directly and skip the app's own check.
const EXACT_HOSTS: ReadonlySet<string> = new Set([
  'fcm.googleapis.com', // Chrome, Edge, Brave, Samsung Internet, Opera (Android and desktop)
  'updates.push.services.mozilla.com', // Firefox
  'web.push.apple.com', // Safari / iPhone home-screen apps
]);
const HOST_SUFFIXES = ['.push.apple.com', '.notify.windows.com']; // Apple and Windows (WNS) use many sub-hosts

export function isAllowedPushEndpoint(endpoint: string): boolean {
  if (endpoint.length < 20 || endpoint.length > 2048) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  // a dot in front of the suffix means "something.notify.windows.com", never "evilnotify.windows.com"
  return EXACT_HOSTS.has(host) || HOST_SUFFIXES.some((s) => host.endsWith(s) && host.length > s.length);
}

const subscriptionSchema = z.object({
  endpoint: z.string().refine(isAllowedPushEndpoint),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,100}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{16,32}$/),
  }),
});

export type ParsedSubscription = { endpoint: string; p256dh: string; auth: string };

/** Returns the three values we store, or null when anything is wrong. Extra fields are ignored. */
export function parsePushSubscription(input: unknown): ParsedSubscription | null {
  const r = subscriptionSchema.safeParse(input);
  if (!r.success) return null;
  return { endpoint: r.data.endpoint, p256dh: r.data.keys.p256dh, auth: r.data.keys.auth };
}

/** For turning notifications off: only the endpoint is needed. */
export function parsePushEndpoint(input: unknown): string | null {
  return typeof input === 'string' && isAllowedPushEndpoint(input) ? input : null;
}