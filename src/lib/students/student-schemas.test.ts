import { describe, expect, it } from 'vitest';
import { CONSENT_TEXT_VERSION, parseStudent } from './student-schemas';

const ok = { name: 'Asha Patil', consent: 'on' };
const BATCH = '3f2b8c1e-9d4a-4b6e-8a17-5c0d2e9f7a31';

describe('parseStudent', () => {
  it('accepts a name with consent, and trims it', () => {
    expect(parseStudent({ ...ok, name: '  Asha Patil  ' })).toEqual({ ok: true, data: { name: 'Asha Patil' } });
  });
  it('accepts every field, including Marathi', () => {
    const r = parseStudent({ name: 'आशा पाटील', parentName: 'सुनील पाटील', parentPhone: '+91 98765 43210', batchId: BATCH, consent: 'on' });
    expect(r).toEqual({ ok: true, data: { name: 'आशा पाटील', parentName: 'सुनील पाटील', parentPhone: '+91 98765 43210', batchId: BATCH } });
  });
  it('treats blank optional boxes as not given', () => {
    expect(parseStudent({ ...ok, parentName: '', parentPhone: '  ', batchId: '' })).toEqual({ ok: true, data: { name: 'Asha Patil' } });
  });
  it('never lets the consent value reach the result', () => {
    const r = parseStudent(ok);
    expect(r.ok && 'consent' in r.data).toBe(false);
  });

  describe('consent', () => {
    for (const v of [undefined, null, '', 'off', 'true', 'yes', 'ON', true, 1, {}, []]) {
      it(`is not agreement: ${JSON.stringify(v)}`, () => {
        expect(parseStudent({ name: 'A', consent: v })).toEqual({ ok: false, error: 'consent_required' });
      });
    }
  });

  describe('name', () => {
    it('is required, even as spaces', () => {
      expect(parseStudent({ name: '', consent: 'on' })).toEqual({ ok: false, error: 'name_required' });
      expect(parseStudent({ name: '   ', consent: 'on' })).toEqual({ ok: false, error: 'name_required' });
      expect(parseStudent({ consent: 'on' }).ok).toBe(false);
    });
    it('matches the database limit of 120', () => {
      expect(parseStudent({ name: 'a'.repeat(120), consent: 'on' }).ok).toBe(true);
      expect(parseStudent({ name: 'a'.repeat(121), consent: 'on' })).toEqual({ ok: false, error: 'name_too_long' });
    });
    it('refuses control characters', () => {
      expect(parseStudent({ name: 'A\nB', consent: 'on' })).toEqual({ ok: false, error: 'name_invalid' });
      expect(parseStudent({ name: 'A\u0000', consent: 'on' })).toEqual({ ok: false, error: 'name_invalid' });
    });
  });

  describe('parent name', () => {
    it('matches the database limit of 120', () => {
      expect(parseStudent({ ...ok, parentName: 'a'.repeat(120) }).ok).toBe(true);
      expect(parseStudent({ ...ok, parentName: 'a'.repeat(121) })).toEqual({ ok: false, error: 'parent_name_too_long' });
    });
    it('refuses control characters', () => {
      expect(parseStudent({ ...ok, parentName: 'x\ty' })).toEqual({ ok: false, error: 'parent_name_invalid' });
    });
  });

  describe('parent phone', () => {
    for (const good of ['9876543210', '+91 98765 43210', '(020) 2345-6789', '0202345678', '1234567', '+911234567890123']) {
      it(`accepts ${good}`, () => {
        expect(parseStudent({ ...ok, parentPhone: good }).ok).toBe(true);
      });
    }
    for (const bad of ['abc', '98765abc43', '123456', '-------', '+ + + + + +', '++++++++', '12345678901234567890', '1234567890123456', '98765\n43210', '९८७६५४३२१०', '9876543210; drop', '<script>']) {
      it(`refuses ${JSON.stringify(bad)}`, () => {
        expect(parseStudent({ ...ok, parentPhone: bad })).toEqual({ ok: false, error: 'parent_phone_invalid' });
      });
    }
  });

  describe('batch', () => {
    it('must be a real UUID', () => {
      expect(parseStudent({ ...ok, batchId: BATCH }).ok).toBe(true);
      for (const bad of ['abc', '1; drop table', BATCH + 'x', ' ' + BATCH]) {
        expect(parseStudent({ ...ok, batchId: bad })).toEqual({ ok: false, error: 'batch_invalid' });
      }
    });
  });

  it('refuses extra fields, so nothing unexpected reaches the database', () => {
    expect(parseStudent({ ...ok, class_id: 'x' }).ok).toBe(false);
    expect(parseStudent({ ...ok, status: 'active' }).ok).toBe(false);
    expect(parseStudent({ ...ok, consent_text_version: 'x' }).ok).toBe(false);
  });
  for (const raw of [null, undefined, 'x', 5, [], true]) {
    it(`rejects ${JSON.stringify(raw)} without throwing`, () => {
      expect(parseStudent(raw).ok).toBe(false);
    });
  }
});

describe('CONSENT_TEXT_VERSION', () => {
  it('fits the database limit of 1 to 50 characters', () => {
    expect(CONSENT_TEXT_VERSION.length >= 1 && CONSENT_TEXT_VERSION.length <= 50).toBe(true);
  });
});