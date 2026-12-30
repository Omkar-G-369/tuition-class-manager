import { describe, it, expect } from "vitest";
import { parseAuthCode } from "./auth-schemas";


describe('parseAuthCode', () => {
  it('accepts a normal code', () => {
    expect(parseAuthCode('3f2a9c1e-77d0-4b1e-9a55-0c6d1f0e2b11')).toBe('3f2a9c1e-77d0-4b1e-9a55-0c6d1f0e2b11');
  });
  it('rejects odd characters, empty, too short and too long', () => {
    for (const bad of ['', 'short', 'has space in it', 'a'.repeat(2049), '../../etc', 'x;y=1&z', null, undefined, 12345678]) {
      expect(parseAuthCode(bad)).toBeNull();
    }
  });
});