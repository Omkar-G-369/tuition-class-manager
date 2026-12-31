import 'server-only'
import { isAllowedPushEndpoint } from './push-schemas'
import webpush from 'web-push'
import { getPushEnv } from './push-config'

export type PushTarget = { endpoint: string, p256dh: string, auth_secret: string };

export async function sendPush(targets: PushTarget[], payload: string): Promise<{ sent: number, failed: number }> {
    let env;
    try{
        env = getPushEnv();
    } catch {
        return { sent: 0, failed: targets.length }
    }

    if(!env || targets.length === 0) return { sent: 0, failed: targets.length };

    const safe = targets.filter((t) => isAllowedPushEndpoint(t.endpoint));
    const result = await Promise.allSettled(
        safe.map((t) => 
            webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth_secret }}, payload, {
                vapidDetails: { subject: env.subject, publicKey: env.publicKey, privateKey: env.privateKey },
                TTL: 60 * 60,
                urgency: 'normal',
                timeout: 5000,
            }),
        ),
    );

    const sent = result.filter((r) => r.status === 'fulfilled').length;
    return { sent, failed: targets.length - sent };
}