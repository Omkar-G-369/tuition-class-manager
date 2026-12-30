import { describe, expect, it } from 'vitest';
import { diffAssignments, parseBatchSelection, parseSaved, parseTeacherFormError, removeTeacherErrorCode } from './teacher-rules';

const A = '123e4567-e89b-12d3-a456-426614174000';
const B = '123e4567-e89b-12d3-a456-426614174001';
const C = '123e4567-e89b-12d3-a456-426614174002';

describe('parseBatchSelection', () => {
  it('accepts uuids and removes duplicates', () => expect(parseBatchSelection([A, B, A])).toEqual([A, B]));
  it('accepts an empty list (untick everything)', () => expect(parseBatchSelection([])).toEqual([]));
  it('one bad value rejects the whole list', () => {
    expect(parseBatchSelection([A, 'nope'])).toBeNull();
    expect(parseBatchSelection([A, null])).toBeNull();
    expect(parseBatchSelection([A, {}])).toBeNull();
  });
  it('rejects non-arrays and huge lists', () => {
    expect(parseBatchSelection(A)).toBeNull();
    expect(parseBatchSelection(undefined)).toBeNull();
    expect(parseBatchSelection(Array.from({ length: 201 }, () => A))).toBeNull();
  });
});

describe('diffAssignments', () => {
  it('adds new and removes unticked', () => {
    expect(diffAssignments([A, B], [B, C])).toEqual({ toAdd: [C], toRemove: [A] });
  });
  it('no change means nothing to do', () => expect(diffAssignments([A], [A])).toEqual({ toAdd: [], toRemove: [] }));
  it('unticking all removes all', () => expect(diffAssignments([A, B], [])).toEqual({ toAdd: [], toRemove: [A, B] }));
  it('from nothing adds all', () => expect(diffAssignments([], [A, B])).toEqual({ toAdd: [A, B], toRemove: [] }));
});

describe('error helpers', () => {
  it('maps remove_teacher errors', () => {
    expect(removeTeacherErrorCode({ code: '28000' })).toBe('not_signed_in');
    expect(removeTeacherErrorCode({ code: '42501' })).toBe('not_allowed');
    expect(removeTeacherErrorCode({ code: 'P0002' })).toBe('not_found');
    expect(removeTeacherErrorCode({ code: 'XX' })).toBe('unknown');
    expect(removeTeacherErrorCode(null)).toBe('unknown');
  });
  it('allowlists page errors', () => {
    expect(parseTeacherFormError('batch_invalid')).toBe('batch_invalid');
    expect(parseTeacherFormError(['not_found'])).toBe('not_found');
    expect(parseTeacherFormError('<b>x</b>')).toBeNull();
    expect(parseTeacherFormError(5)).toBeNull();
  });
  it('only 1 means saved', () => {
    expect(parseSaved('1')).toBe(true);
    expect(parseSaved('true')).toBe(false);
    expect(parseSaved(undefined)).toBe(false);
  });
});