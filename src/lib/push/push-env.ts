// Reads the three push settings. Pure (takes the values as an argument) so it can be tested.
// getPushEnv() in push-config.ts is the server-only function that feeds process.env into it.

export type PushEnv = { publicKey: string; privateKey: string; subject: string };
export type RawPushEnv = {
  NEXT_PUBLIC_VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
};

/**
 * Returns null when push is simply not set up (all three empty): the app then works without notifications.
 * Throws when it is HALF set up or malformed, because silent half-working notifications are hard to debug.
 * Error messages never contain the values.
 */
export function parsePushEnv(raw: RawPushEnv): PushEnv | null {
  const publicKey = raw.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';
  const privateKey = raw.VAPID_PRIVATE_KEY?.trim() ?? '';
  const subject = raw.VAPID_SUBJECT?.trim() ?? '';
  if (!publicKey && !privateKey && !subject) return null;

  if (!/^[A-Za-z0-9_-]{87}$/.test(publicKey)) throw new Error('NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing or malformed');
  if (!/^[A-Za-z0-9_-]{43}$/.test(privateKey)) throw new Error('VAPID_PRIVATE_KEY is missing or malformed');
  const mail = /^mailto:[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(subject);
  const web = /^https:\/\/[^\s]+$/.test(subject);
  if (!mail && !web) throw new Error('VAPID_SUBJECT must be mailto:you@yourdomain or an https address');
  // the placeholder from the setup instructions: push services use this address to contact you about abuse
  if (mail && /^(example\.(com|org|net)|[^.]+\.test)$/i.test(mail[1] ?? '')) throw new Error('VAPID_SUBJECT still has a placeholder address');
  return { publicKey, privateKey, subject };
}
