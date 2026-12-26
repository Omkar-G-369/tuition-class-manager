// src/lib/class-errors.ts
export type ClassErrorCode = 'limit_reached' | 'not_signed_in' | 'unknown';

// Maps a Postgres error code to a short code. The raw message is never shown to the user.
export function classErrorCode(error: { code?: string } | null | undefined): ClassErrorCode {
  switch (error?.code) {
    case '54000':
      return 'limit_reached';
    case '28000':
      return 'not_signed_in';
    default:
      return 'unknown';
  }
}


export const FORM_ERROR_CODES = [
    "name_too_long",
    "name_required",
    "name_invalid",
    "limit_reached",
    "unknown"
] as const

export type FormErrorCode = (typeof FORM_ERROR_CODES)[number];

export function parseFormErrorCode (value: unknown): FormErrorCode | null  {
    const first = Array.isArray(value) ? value[0] : value;
    return FORM_ERROR_CODES.find((c) => c === first) ?? null;
}