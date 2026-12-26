import { describe, expect, it } from 'vitest';
import { parseAuthCode, parseCreateClass, parseLocale, parseTheme } from './schemas';

describe('parseCreateClass', () => {
  it('accepts a normal class and trims the name', () => {
    expect(parseCreateClass({ name: '  Sharma Classes  '  })).toEqual({
      ok: true,
      data: { name: 'Sharma Classes'  },
    });
  });

  it('accepts Marathi and Hindi names', () => {
    const r1 = parseCreateClass({ name: 'शर्मा क्लासेस', });
    const r2 = parseCreateClass({ name: 'गणित अकादमी' });
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
  });

  it('accepts exactly 120 characters and rejects 121', () => {
    expect(parseCreateClass({ name: 'a'.repeat(120) }).ok).toBe(true);
    expect(parseCreateClass({ name: 'a'.repeat(121) })).toEqual({
      ok: false,
      errors: { name: 'name_too_long' },
    });
  });

  it('rejects empty and whitespace-only names', () => {
    expect(parseCreateClass({ name: ''  })).toEqual({ ok: false, errors: { name: 'name_required' } });
    expect(parseCreateClass({ name: '    '  })).toEqual({ ok: false, errors: { name: 'name_required' } });
  });

  it('rejects control characters, including newlines', () => {
    for (const bad of ['Line\nbreak', 'Tab\there', 'Nul\u0000l', 'Esc\u001B[0m']) {
      expect(parseCreateClass({ name: bad  })).toEqual({ ok: false, errors: { name: 'name_invalid' } });
    }
  });

  // it('rejects an unknown language', () => {
  //   expect(parseCreateClass({ name: 'Class'})).toEqual({
  //     ok: false,
  //     errors: { language: 'language_invalid' },
  //   });
  // });

  // it('rejects wrong types and missing fields without throwing', () => {
  //   for (const raw of [null, undefined, 'x', 5, [], {}, { name: 5  }, { name: 'A' }]) {
  //     expect(parseCreateClass(raw).ok).toBe(false);
  //   }
  // });

  it('rejects extra fields (nothing unexpected reaches the database call)', () => {
    expect(parseCreateClass({ name: 'A' , role: 'owner' }).ok).toBe(false);
    expect(parseCreateClass({ name: 'A' , created_by: 'x' }).ok).toBe(false);
  });
});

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
