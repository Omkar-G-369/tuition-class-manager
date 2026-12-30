import { describe, expect, it } from 'vitest';
import { parseCreateStudentResult, studentDbErrorCode } from './student-rpc';

const EID = '3f2b8c1e-9d4a-4b6e-8a17-5c0d2e9f7a31';

describe('parseCreateStudentResult', () => {
  it('reads a created student', () => {
    expect(parseCreateStudentResult({ status: 'created', enrollment_id: EID, student_code: 'CP-ABCDE-23456' })).toEqual({
      status: 'created', enrollmentId: EID, studentCode: 'CP-ABCDE-23456',
    });
  });
  it('reads a duplicate warning and keeps at most 5 names', () => {
    const matches = Array.from({ length: 8 }, (_, i) => ({ enrollment_id: EID, name: `N${i}` }));
    const r = parseCreateStudentResult({ status: 'duplicate_warning', matches });
    expect(r).toEqual({ status: 'duplicate', names: ['N0', 'N1', 'N2', 'N3', 'N4'] });
  });
  it('ignores match entries without a text name', () => {
    expect(parseCreateStudentResult({ status: 'duplicate_warning', matches: [{ name: 5 }, null, 'x', { name: 'Asha' }] })).toEqual({
      status: 'duplicate', names: ['Asha'],
    });
  });
  it('refuses a code that could not have come from the database', () => {
    for (const code of ['', 'CP-ABCDE-2345', 'cp-abcde-23456', 'CP-ABCDE-2345O', 'CP-ABCDE-2345I', 'CP-ABCD1-23456', 'CP-ABCDE-234560', 'XX-ABCDE-23456', 5, null]) {
      expect(parseCreateStudentResult({ status: 'created', enrollment_id: EID, student_code: code })).toBeNull();
    }
  });
  it('refuses a bad enrollment id', () => {
    for (const id of ['', 'abc', EID + 'x', 5, null, undefined]) {
      expect(parseCreateStudentResult({ status: 'created', enrollment_id: id, student_code: 'CP-ABCDE-23456' })).toBeNull();
    }
  });
  for (const bad of [null, undefined, 'created', 5, [], {}, { status: 'other' }, { status: 'duplicate_warning' }, { status: 'duplicate_warning', matches: 'x' }]) {
    it(`returns null for ${JSON.stringify(bad)}`, () => {
      expect(parseCreateStudentResult(bad)).toBeNull();
    });
  }
});

describe('studentDbErrorCode', () => {
  it('maps the known codes', () => {
    expect(studentDbErrorCode({ code: '28000' })).toBe('not_signed_in');
    expect(studentDbErrorCode({ code: '42501' })).toBe('not_allowed');
    expect(studentDbErrorCode({ code: '22023' })).toBe('invalid_input');
  });
  for (const e of [{ code: '54000' }, { code: '42501 ' }, { code: '' }, {}, null, undefined]) {
    it(`unknown for ${JSON.stringify(e)}`, () => {
      expect(studentDbErrorCode(e)).toBe('unknown');
    });
  }
});