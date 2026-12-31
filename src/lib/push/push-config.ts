import 'server-only';
import { parsePushEnv, type PushEnv } from './push-env';

// Static property names, as Next.js needs for NEXT_PUBLIC_ values. VAPID_PRIVATE_KEY has no NEXT_PUBLIC_
// prefix, so it can never reach the browser; 'server-only' makes the build fail if a client file imports this.
export function getPushEnv(): PushEnv | null {
  return parsePushEnv({
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
  });
}
