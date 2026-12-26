import { describe, expect, it } from 'vitest';
import { localeFromAcceptLanguage, preferenceCookieOptions } from './preferences';

describe('localeFromAcceptLanguage', () => {
  it('picks Marathi, Hindi or English from the phone language', () => {
    expect(localeFromAcceptLanguage('mr-IN,mr;q=0.9,en;q=0.5')).toBe('mr');
    expect(localeFromAcceptLanguage('hi-IN,hi;q=0.9')).toBe('hi');
    expect(localeFromAcceptLanguage('en-GB')).toBe('en');
  });
  it('uses the first supported language in the list', () => {
    expect(localeFromAcceptLanguage('fr-FR,hi;q=0.8,mr;q=0.7')).toBe('hi');
    expect(localeFromAcceptLanguage('ta-IN, mr')).toBe('mr');
  });
  it('falls back to English for anything else', () => {
    for (const v of ['', 'fr-FR', 'xx', '*', ';;;', ',,,', null, undefined]) {
      expect(localeFromAcceptLanguage(v)).toBe('en');
    }
  });
  it('is not fooled by look-alikes', () => {
    expect(localeFromAcceptLanguage('mrx')).toBe('en');
    expect(localeFromAcceptLanguage('<script>')).toBe('en');
  });
  it('ignores a huge header', () => {
    expect(localeFromAcceptLanguage('x,'.repeat(5000) + 'mr')).toBe('en');
  });
});

describe('preferenceCookieOptions', () => {
  it('is httpOnly, SameSite=Lax and lasts a year', () => {
    const o = preferenceCookieOptions();
    expect(o.httpOnly).toBe(true);
    expect(o.sameSite).toBe('lax');
    expect(o.path).toBe('/');
    expect(o.maxAge).toBe(31536000);
  });
});
