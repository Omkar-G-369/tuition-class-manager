import { describe, expect, it } from 'vitest';
import { parseUuid } from './ids';

describe('parseUuid', () => {
  it('accepts a real UUID', () => {
    expect(parseUuid('3f2b8c1e-9d4a-4b6e-8a17-5c0d2e9f7a31')).toBe('3f2b8c1e-9d4a-4b6e-8a17-5c0d2e9f7a31');
  });
  for (const bad of ['', 'abc', '1; drop table students', '3f2b8c1e-9d4a-4b6e-8a17-5c0d2e9f7a3', '3f2b8c1e-9d4a-4b6e-8a17-5c0d2e9f7a31x', ' 3f2b8c1e-9d4a-4b6e-8a17-5c0d2e9f7a31', '../etc/passwd', null, undefined, 5, {}, []]) {
    it(`refuses ${JSON.stringify(bad)}`, () => {
      expect(parseUuid(bad)).toBeNull();
    });
  }
});