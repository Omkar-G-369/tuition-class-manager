import { parseLocale, parseTheme } from "./preference-schemas";
import { describe, it, expect } from "vitest";

describe('parseLocale / parseTheme', () => {
  it('pass valid values through', () => {
    expect(parseLocale('mr')).toBe('mr');
    expect(parseTheme('dark')).toBe('dark');
  });
  it('fall back to defaults for anything tampered', () => {
    for (const bad of ['', 'EN', 'en-IN', '../x', '<script>', null, undefined, 1, {}]) {
      expect(parseLocale(bad)).toBe('en');
      expect(parseTheme(bad)).toBe('system');
    }
  });
});