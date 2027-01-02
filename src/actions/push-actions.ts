'use server';

import { requireUser } from '@/lib/auth/auth';
import { parsePushEndpoint, parsePushSubscription } from '@/lib/push/push-schemas';
import type { PushActionResult } from '@/lib/push/push-action-result';
import { parsePushPrefs } from '@/lib/push/push-prefs';

// Turn notifications on for THIS device. Called from the browser, so the input is untrusted:
// it is validated here (zod, and the push-service allowlist) and again by the database.
export async function savePushSubscription(input: unknown): Promise<PushActionResult> {
  const sub = parsePushSubscription(input);
  if (!sub) return { ok: false, error: 'invalid' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.p256dh,
    p_auth: sub.auth,
  });
  return error ? { ok: false, error: 'unknown' } : { ok: true };
}

// Turn notifications off for this device. The database only ever removes the caller's own row.
export async function removePushSubscription(input: unknown): Promise<PushActionResult> {
  const endpoint = parsePushEndpoint(input);
  if (!endpoint) return { ok: false, error: 'invalid' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('remove_push_subscription', { p_endpoint: endpoint });
  return error ? { ok: false, error: 'unknown' } : { ok: true };
}


export async function setPushPreferences(input: unknown): Promise<PushActionResult> {
  const prefs = parsePushPrefs(input);
  if (!prefs) return { ok: false, error: 'invalid' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('set_push_preferences', {
    p_attendance: prefs.attendance,
    p_joined: prefs.joined,
    p_assigned: prefs.assigned,
  });
  return error ? { ok: false, error: 'unknown' } : { ok: true };
}