import { describe, expect, it } from 'vitest';
import { parseCreateClass } from './class-schemas';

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