import { describe, expect, it } from 'vitest';
import { batchDbErrorCode, parseBatch, parseBatchFormError } from './batch-schemas';

describe('parseBatch', () => {
  it('accepts a name only, and trims it', () => {
    expect(parseBatch({ name: '  Std 8 Maths  ' })).toEqual({ ok: true, data: { name: 'Std 8 Maths' } });
  });
  it('treats blank optional boxes as not given', () => {
    expect(parseBatch({ name: 'A', subject: '', standard: '   ', timing: '' })).toEqual({ ok: true, data: { name: 'A' } });
  });
  it('accepts all fields, including Marathi and Hindi', () => {
    const r = parseBatch({ name: 'गणित', subject: 'गणित', standard: 'आठवी', timing: 'संध्या ६ ते ७' });
    expect(r.ok).toBe(true);
  });
  it('enforces the same limits as the database', () => {
    expect(parseBatch({ name: 'a'.repeat(120) }).ok).toBe(true);
    expect(parseBatch({ name: 'a'.repeat(121) })).toEqual({ ok: false, error: 'name_too_long' });
    expect(parseBatch({ name: 'A', subject: 'a'.repeat(121) })).toEqual({ ok: false, error: 'subject_too_long' });
    expect(parseBatch({ name: 'A', standard: 'a'.repeat(61) })).toEqual({ ok: false, error: 'standard_too_long' });
    expect(parseBatch({ name: 'A', standard: 'a'.repeat(60) }).ok).toBe(true);
    expect(parseBatch({ name: 'A', timing: 'a'.repeat(121) })).toEqual({ ok: false, error: 'timing_too_long' });
  });
  it('requires a name, even if it is only spaces', () => {
    expect(parseBatch({ name: '' })).toEqual({ ok: false, error: 'name_required' });
    expect(parseBatch({ name: '    ' })).toEqual({ ok: false, error: 'name_required' });
    expect(parseBatch({}).ok).toBe(false);
  });
  it('refuses control characters', () => {
    expect(parseBatch({ name: 'A\nB' })).toEqual({ ok: false, error: 'name_invalid' });
    expect(parseBatch({ name: 'A', subject: 'x\ty' })).toEqual({ ok: false, error: 'subject_invalid' });
    expect(parseBatch({ name: 'A', timing: 'x\u0000y' })).toEqual({ ok: false, error: 'timing_invalid' });
  });
  it('refuses extra fields, so nothing unexpected reaches the database', () => {
    expect(parseBatch({ name: 'A', class_id: 'x' }).ok).toBe(false);
    expect(parseBatch({ name: 'A', archived_at: '2026-01-01' }).ok).toBe(false);
  });
  for (const raw of [null, undefined, 'x', 5, [], { name: 5 }, { name: null }, { name: 'A', subject: 5 }]) {
    it(`rejects ${JSON.stringify(raw)} without throwing`, () => {
      expect(parseBatch(raw).ok).toBe(false);
    });
  }
});

describe('parseBatchFormError', () => {
  it('understands every field and reason', () => {
    expect(parseBatchFormError('name_required')).toEqual({ kind: 'field', field: 'name', reason: 'required' });
    expect(parseBatchFormError('timing_too_long')).toEqual({ kind: 'field', field: 'timing', reason: 'too_long' });
    expect(parseBatchFormError('standard_invalid')).toEqual({ kind: 'field', field: 'standard', reason: 'invalid' });
  });
  it('understands the two general errors', () => {
    expect(parseBatchFormError('not_allowed')).toEqual({ kind: 'general', code: 'not_allowed' });
    expect(parseBatchFormError('unknown')).toEqual({ kind: 'general', code: 'unknown' });
  });
  it('takes the first value when the address bar repeats the parameter', () => {
    expect(parseBatchFormError(['name_required', 'x'])).toEqual({ kind: 'field', field: 'name', reason: 'required' });
  });
  for (const bad of ['', 'NAME_REQUIRED', 'name_', 'name_required ', 'class_required', '<script>alert(1)</script>', '__proto__', undefined, null, 5, {}, []]) {
    it(`ignores ${JSON.stringify(bad)}`, () => {
      expect(parseBatchFormError(bad)).toBeNull();
    });
  }
});

describe('batchDbErrorCode', () => {
  it('maps only 42501 to not_allowed', () => {
    expect(batchDbErrorCode({ code: '42501' })).toBe('not_allowed');
  });
  for (const e of [{ code: '23505' }, { code: '42501 ' }, {}, null, undefined]) {
    it(`unknown for ${JSON.stringify(e)}`, () => {
      expect(batchDbErrorCode(e)).toBe('unknown');
    });
  }
});