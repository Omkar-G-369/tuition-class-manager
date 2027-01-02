import type { PushTarget } from './send-push';

/** Turns what the database function returned into clean targets. Anything unexpected is dropped, never trusted. */
export function parsePushTargets(data: unknown): PushTarget[] {
  if (!Array.isArray(data)) return [];
  const out: PushTarget[] = [];
  for (const row of data) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    if (typeof r.endpoint === 'string' && typeof r.p256dh === 'string' && typeof r.auth_secret === 'string') {
      out.push({ endpoint: r.endpoint, p256dh: r.p256dh, auth_secret: r.auth_secret });
    }
    if (out.length >= 50) break; // a class has a handful of owners with a few devices each
  }
  return out;
}
