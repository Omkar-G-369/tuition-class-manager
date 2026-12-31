import { describe, expect, it } from 'vitest';
import { isAllowedPushEndpoint, parsePushEndpoint, parsePushSubscription } from './push-schemas';

const KEY = 'A'.repeat(87);
const AUTH = 'B'.repeat(22);
const FCM = 'https://fcm.googleapis.com/fcm/send/abcdef123456';
const sub = (endpoint: string) => ({ endpoint, keys: { p256dh: KEY, auth: AUTH } });

describe('push endpoint (SSRF guard)', () => {
  it('accepts the real push services', () => {
    for (const e of [
      FCM,
      'https://updates.push.services.mozilla.com/wpush/v2/abcdef123456',
      'https://web.push.apple.com/QabcdefGHIJKLMN',
      'https://wns2-par02p.notify.windows.com/w/?token=abc123',
      'https://api.push.apple.com/3/device/abcdef',
    ]) expect(isAllowedPushEndpoint(e), e).toBe(true);
  });

  it('refuses plain http, internal addresses and IPs', () => {
    for (const e of [
      'http://fcm.googleapis.com/fcm/send/abcdef123456',
      'https://localhost/fcm/send/abcdef123456789',
      'https://127.0.0.1/fcm/send/abcdef123456789',
      'https://169.254.169.254/latest/meta-data/',
      'https://[::1]/fcm/send/abcdef123456789',
      'https://10.0.0.5/internal/abcdefghijkl',
    ]) expect(isAllowedPushEndpoint(e), e).toBe(false);
  });

  it('refuses look-alike hosts', () => {
    for (const e of [
      'https://fcm.googleapis.com.evil.example/fcm/send/abcdef12345',
      'https://evilnotify.windows.com/w/?token=abcdef123456',
      'https://.notify.windows.com/w/?token=abcdefghijklmnop',
      'https://.push.apple.com/3/device/abcdefghijklmnop',
      'https://notify.windows.com/w/?token=abcdefghijklmnop',
      'https://evil.example/fcm.googleapis.com/abcdefghijklmn',
      'https://fcm.googleapis.com@evil.example/fcm/send/abcdef1234',
      'https://fcm.googleapis.com:8443/fcm/send/abcdef123456789',
      'https://user:pass@fcm.googleapis.com/fcm/send/abcdef123456',
    ]) expect(isAllowedPushEndpoint(e), e).toBe(false);
  });

  it('refuses junk and wrong lengths', () => {
    expect(isAllowedPushEndpoint('')).toBe(false);
    expect(isAllowedPushEndpoint('not a url at all, long enough ok')).toBe(false);
    expect(isAllowedPushEndpoint(FCM + 'a'.repeat(2100))).toBe(false);
  });
});

describe('parsePushSubscription', () => {
  it('accepts what a browser sends and ignores extra fields', () => {
    expect(parsePushSubscription({ ...sub(FCM), expirationTime: null })).toEqual({ endpoint: FCM, p256dh: KEY, auth: AUTH });
  });
  it('refuses bad keys and bad shapes', () => {
    expect(parsePushSubscription({ endpoint: FCM, keys: { p256dh: 'short', auth: AUTH } })).toBeNull();
    expect(parsePushSubscription({ endpoint: FCM, keys: { p256dh: KEY, auth: '!!' } })).toBeNull();
    expect(parsePushSubscription({ endpoint: FCM })).toBeNull();
    expect(parsePushSubscription(null)).toBeNull();
    expect(parsePushSubscription('x')).toBeNull();
    expect(parsePushSubscription(sub('http://fcm.googleapis.com/fcm/send/abcdef123456'))).toBeNull();
  });
});

describe('parsePushEndpoint', () => {
  it('only passes allowed endpoint strings', () => {
    expect(parsePushEndpoint(FCM)).toBe(FCM);
    expect(parsePushEndpoint('https://evil.example/abcdefghijklmnopqrstuvwxyz')).toBeNull();
    expect(parsePushEndpoint(42)).toBeNull();
    expect(parsePushEndpoint(undefined)).toBeNull();
  });
});
