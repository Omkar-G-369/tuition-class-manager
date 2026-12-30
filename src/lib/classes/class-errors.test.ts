import { describe, it, expect } from "vitest";
import { classErrorCode, FORM_ERROR_CODES, parseFormErrorCode } from "./class-errors";

describe('check class error codes', () => {
    const unknownCodes = ['32000', '46000', '12000'];

   it('allow only code for 54000', () => {
    expect(classErrorCode({ code: "54000" })).toBe('limit_reached')
   });

   it('allow only code for 28000', () => {
    expect(classErrorCode({ code: "28000" })).toBe('not_signed_in')
   });

   for (const input of [{}, undefined, null]) {
        it(`unknown for ${JSON.stringify(input)}`, () => {
            expect(classErrorCode(input)).toBe('unknown');
        });
    }

   it('allow unknow for default of empty property', () => {
    for(const code of unknownCodes) expect(classErrorCode({ code: code })).toBe('unknown');
   });

});

describe('parseFormErrorCode', () => {
    for(const code of FORM_ERROR_CODES) {
        it(`accepts ${code}`, () => {
            expect(parseFormErrorCode(code)).toBe(code) 
        });
    }

    it('allow only limit_reached error code', () => {
        expect(parseFormErrorCode(['limit_reached', 'x'])).toBe('limit_reached') 
    });

    for(const bad of ['', 'LIMIT_REACHED', 'not_signed_in', '<script>alert(1)</script>', '__proto__', 'constructor', undefined, null, 5, {}, []]) {
        it(`ignores ${JSON.stringify(bad)}`, () => {
            expect(parseFormErrorCode(bad)).toBe(null) 
        });
    }
})
