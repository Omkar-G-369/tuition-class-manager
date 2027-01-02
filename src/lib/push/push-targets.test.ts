import { describe, expect, it } from 'vitest';
import { parsePushTargets } from './push-targets';

const ok = { endpoint: 'https://fcm.googleapis.com/x', p256dh: 'k', auth_secret: 'a' };

describe('parsePushTargets', () => {
  it('keeps good rows and only the three fields we use', () => {
    expect(parsePushTargets([{ ...ok, id: 'x', extra: 1 }])).toEqual([ok]);
  });
  it('drops rows with missing or wrong-typed fields', () => {
    expect(parsePushTargets([{ endpoint: 'e' }, { ...ok, p256dh: 1 }, null, 'x', 5, { ...ok, auth_secret: undefined }, ok])).toEqual([ok]);
  });
  it('returns nothing for anything that is not a list', () => {
    for (const v of [null, undefined, {}, 'x', 1]) expect(parsePushTargets(v)).toEqual([]);
  });
  it('never returns more than 50', () => {
    expect(parsePushTargets(Array.from({ length: 80 }, () => ok)).length).toBe(50);
  });
});
