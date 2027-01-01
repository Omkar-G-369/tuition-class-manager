import { describe, expect, it } from 'vitest';
import { parseSlotForm, parseSlotTime, parseTimetableError, parseWeekday, timetableDbError } from './timetable-schemas';

const ID = '3f2b8c1e-5d4a-4b7e-9a10-1c2d3e4f5a6b';
const ID2 = '7a9c2e44-1b3d-4f60-8e5a-0d1c2b3a4f5e';
const form = (over: Record<string, unknown> = {}) => ({
  sessionId: ID, weekdays: ['1'], start: '17:00', end: '18:00', subjectId: ID2, teacherId: '', groupId: '', ...over,
});

describe('parseSlotTime', () => {
  it('accepts HH:MM and adds seconds', () => {
    expect(parseSlotTime('17:05')).toBe('17:05:00');
    expect(parseSlotTime('00:00')).toBe('00:00:00');
    expect(parseSlotTime('23:59')).toBe('23:59:00');
  });
  it('refuses everything else', () => {
    for (const v of ['24:00', '7:00', '17:60', '17:00:00', '', ' 17:00', 'abc', null, undefined, 1700]) expect(parseSlotTime(v), String(v)).toBeNull();
  });
});

describe('parseWeekday', () => {
  it('accepts 1..7 only', () => {
    expect(parseWeekday('1')).toBe(1);
    expect(parseWeekday('7')).toBe(7);
    expect(parseWeekday(3)).toBe(3);
  });
  it('refuses odd shapes', () => {
    for (const v of ['0', '8', '01', '1.0', ' 1', '', null, undefined, 1.5, '1e0', 'x']) expect(parseWeekday(v), String(v)).toBeNull();
  });
});

describe('parseSlotForm', () => {
  it('parses a normal new slot with several weekdays', () => {
    const r = parseSlotForm(form({ weekdays: ['1', '3', '5'], teacherId: ID2, groupId: ID }), true);
    expect(r?.weekdays).toEqual([1, 3, 5]);
    expect(r?.start).toBe('17:00:00');
    expect(r?.teacherId).toBe(ID2);
    expect(r?.groupId).toBe(ID);
  });
  it('turns empty teacher and group into null', () => {
    const r = parseSlotForm(form(), true);
    expect(r?.teacherId).toBeNull();
    expect(r?.groupId).toBeNull();
  });
  it('an edit takes exactly one weekday, a new slot up to seven', () => {
    expect(parseSlotForm(form({ weekdays: ['1', '2'] }), false)).toBeNull();
    expect(parseSlotForm(form({ weekdays: ['1', '2'] }), true)).not.toBeNull();
    expect(parseSlotForm(form({ weekdays: [] }), true)).toBeNull();
    expect(parseSlotForm(form({ weekdays: ['1', '2', '3', '4', '5', '6', '7', '1'] }), true)).toBeNull();
  });
  it('refuses a repeated weekday, a bad weekday and null weekdays', () => {
    expect(parseSlotForm(form({ weekdays: ['2', '2'] }), true)).toBeNull();
    expect(parseSlotForm(form({ weekdays: ['8'] }), true)).toBeNull();
    expect(parseSlotForm(form({ weekdays: [null] }), true)).toBeNull();
    expect(parseSlotForm(form({ weekdays: [''] }), true)).toBeNull();
  });
  it('refuses end before or equal to start, and bad times', () => {
    expect(parseSlotForm(form({ start: '18:00', end: '17:00' }), true)).toBeNull();
    expect(parseSlotForm(form({ start: '17:00', end: '17:00' }), true)).toBeNull();
    expect(parseSlotForm(form({ start: '25:00' }), true)).toBeNull();
    expect(parseSlotForm(form({ end: null }), true)).toBeNull();
  });
  it('refuses bad ids and extra fields', () => {
    expect(parseSlotForm(form({ sessionId: 'nope' }), true)).toBeNull();
    expect(parseSlotForm(form({ subjectId: '' }), true)).toBeNull();
    expect(parseSlotForm(form({ teacherId: 'x' }), true)).toBeNull();
    expect(parseSlotForm(form({ groupId: '1 or 1=1' }), true)).toBeNull();
    expect(parseSlotForm({ ...form(), classId: ID }, true)).toBeNull();
    expect(parseSlotForm(null, true)).toBeNull();
  });
});

describe('timetableDbError', () => {
  it('maps every database rule to its own code', () => {
    expect(timetableDbError({ code: '23P01', message: 'teacher is busy' })).toBe('teacher_busy');
    expect(timetableDbError({ code: '23P01', message: 'slots overlap' })).toBe('overlap');
    expect(timetableDbError({ code: '22023', message: 'invalid session' })).toBe('invalid_session');
    expect(timetableDbError({ code: '22023', message: 'weekday is not one of the session days' })).toBe('invalid_weekday');
    expect(timetableDbError({ code: '22023', message: 'slot is outside the session time' })).toBe('outside_session');
    expect(timetableDbError({ code: '22023', message: 'invalid subject' })).toBe('invalid_subject');
    expect(timetableDbError({ code: '22023', message: 'invalid group' })).toBe('invalid_group');
    expect(timetableDbError({ code: '22023', message: 'invalid teacher' })).toBe('invalid_teacher');
    expect(timetableDbError({ code: '23514' })).toBe('invalid_input');
    expect(timetableDbError({ code: '22P02' })).toBe('invalid_input');
    expect(timetableDbError({ code: '54000' })).toBe('limit_reached');
    expect(timetableDbError({ code: '55006' })).toBe('in_use');
    expect(timetableDbError({ code: '23505' })).toBe('name_taken');
    expect(timetableDbError({ code: '42501' })).toBe('not_allowed');
    expect(timetableDbError({ code: '28000' })).toBe('not_signed_in');
  });
  it('never passes database text through', () => {
    expect(timetableDbError({ code: '22023', message: 'something new' })).toBe('unknown');
    expect(timetableDbError({ code: 'XX000', message: 'secret table name' })).toBe('unknown');
    expect(timetableDbError(null)).toBe('unknown');
  });
});

describe('parseTimetableError', () => {
  it('accepts only our own codes', () => {
    expect(parseTimetableError('teacher_busy')).toBe('teacher_busy');
    expect(parseTimetableError(['overlap', 'x'])).toBe('overlap');
    expect(parseTimetableError('<script>')).toBeNull();
    expect(parseTimetableError(undefined)).toBeNull();
  });
});
