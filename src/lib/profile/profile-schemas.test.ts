import { describe, expect, it } from 'vitest';
import { parseProfile } from './profile-schemas';
describe('parseProfile', () => {
  it('trims and accepts optional phone', () => {
    expect(parseProfile({ name: '  Asha  ', phone: ' ' })).toEqual({ ok: true, data: { name: 'Asha', phone: null } });
    expect(parseProfile({ name: 'Asha', phone: '+91 9876543210' }).ok).toBe(true);
  });
  it('rejects invalid input', () => {
    for (const input of [null, {}, { name: '', phone: null }, { name: 'a'.repeat(81), phone: null },
      { name: 'A\u0000', phone: null }, { name: 'A', phone: 'letters' }, { name: 'A', phone: '-------' },
      { name: 'A', phone: null, email: 'x' }]) expect(parseProfile(input).ok).toBe(false);
  });
});
