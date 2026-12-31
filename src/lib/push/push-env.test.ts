import { describe, expect, it } from 'vitest';
import { parsePushEnv } from './push-env';

const PUB = 'B'.repeat(87);
const PRIV = 'C'.repeat(43);
const ok = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: PUB, VAPID_PRIVATE_KEY: PRIV, VAPID_SUBJECT: 'mailto:owner@classpro.in' };

describe('parsePushEnv', () => {
  it('returns null when push is not configured at all', () => {
    expect(parsePushEnv({})).toBeNull();
    expect(parsePushEnv({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: ' ', VAPID_PRIVATE_KEY: '', VAPID_SUBJECT: '' })).toBeNull();
  });
  it('accepts a valid setup (mailto or https subject)', () => {
    expect(parsePushEnv(ok)).toEqual({ publicKey: PUB, privateKey: PRIV, subject: 'mailto:owner@classpro.in' });
    expect(parsePushEnv({ ...ok, VAPID_SUBJECT: 'https://classpro.example.in' })?.subject).toBe('https://classpro.example.in');
  });
  it('throws when it is only half set up', () => {
    expect(() => parsePushEnv({ ...ok, VAPID_PRIVATE_KEY: undefined })).toThrow();
    expect(() => parsePushEnv({ ...ok, NEXT_PUBLIC_VAPID_PUBLIC_KEY: undefined })).toThrow();
    expect(() => parsePushEnv({ ...ok, VAPID_SUBJECT: undefined })).toThrow();
  });
  it('throws on malformed keys and subjects', () => {
    expect(() => parsePushEnv({ ...ok, VAPID_PRIVATE_KEY: 'short' })).toThrow();
    expect(() => parsePushEnv({ ...ok, NEXT_PUBLIC_VAPID_PUBLIC_KEY: PUB + '=' })).toThrow();
    expect(() => parsePushEnv({ ...ok, VAPID_SUBJECT: 'owner@classpro.in' })).toThrow();
    expect(() => parsePushEnv({ ...ok, VAPID_SUBJECT: 'http://classpro.example.in' })).toThrow();
  });
  it('refuses the placeholder address from the setup steps', () => {
    expect(() => parsePushEnv({ ...ok, VAPID_SUBJECT: 'mailto:you@example.com' })).toThrow();
  });
  it('never puts the key in the error text', () => {
    let message = '';
    try { parsePushEnv({ ...ok, VAPID_SUBJECT: 'bad' }); } catch (e) { message = String((e as Error).message); }
    expect(message.includes(PRIV)).toBe(false);
    expect(message.includes(PUB)).toBe(false);
  });
});
