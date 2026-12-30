import { expect, it } from 'vitest';
import { parseGroupName, parseGroupId, groupDbErrorCode, parseGroupFormError } from './group-schemas';
it('validates group names and identifiers', () => {
  expect(parseGroupName({ name: ' Semi ' })).toEqual({ ok: true, name: 'Semi' });
  for (const input of [null, {}, { name: '' }, { name: 'a'.repeat(41) }, { name: 'a\u0000b' }, { name: '\nA' }, { name: 'A', extra: true }])
    expect(parseGroupName(input).ok).toBe(false);
  expect(parseGroupId('bad')).toBeNull();
});
it('maps database errors and allowlists URL errors', () => {
  expect(groupDbErrorCode({ code: '23505' })).toBe('name_taken');
  expect(groupDbErrorCode({ code: '55006' })).toBe('in_use');
  expect(groupDbErrorCode({ code: '54000' })).toBe('too_many');
  expect(groupDbErrorCode({ code: '42501' })).toBe('not_allowed');
  expect(parseGroupFormError('bad')).toBeNull();
  expect(parseGroupFormError(['in_use'])).toBe('in_use');
});
