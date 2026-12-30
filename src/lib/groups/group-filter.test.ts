import { expect, it } from 'vitest';
import { parseGroupFilter, groupHref } from './group-filter';
const id = '123e4567-e89b-12d3-a456-426614174000';
it('parses only supported filters', () => {
  expect(parseGroupFilter(id)).toEqual({ kind: 'group', id });
  expect(parseGroupFilter('none')).toEqual({ kind: 'none' });
  for (const value of [undefined, 'all', 'bad', '<script>', {}]) expect(parseGroupFilter(value)).toEqual({ kind: 'all' });
});
it('keeps the filter and date when paging', () => {
  expect(groupHref('/app/students', { kind: 'group', id }, 2)).toBe(`/app/students?group=${id}&page=2`);
  expect(groupHref('/app/attendance/x', { kind: 'none' }, 1, '2026-12-29')).toBe('/app/attendance/x?group=none&date=2026-12-29');
});
