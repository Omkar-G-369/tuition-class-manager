// Minimal types for the "web-push" package. It ships without types, so instead of adding a second package
// (@types/web-push) we describe only the parts we use. If we start using more, extend this file.
declare module 'web-push' {
  export interface PushSubscription {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }
  export interface RequestOptions {
    TTL?: number; // seconds the push service keeps the message if the device is offline
    urgency?: 'very-low' | 'low' | 'normal' | 'high';
    timeout?: number; // milliseconds
    vapidDetails?: { subject: string; publicKey: string; privateKey: string };
  }
  export interface SendResult {
    statusCode: number;
  }
  export class WebPushError extends Error {
    statusCode: number;
  }
  export function sendNotification(subscription: PushSubscription, payload?: string, options?: RequestOptions): Promise<SendResult>;
  const webpush: { sendNotification: typeof sendNotification };
  export default webpush;
}
