import { z } from 'zod';
import { NO_CONTROL_CHARS } from '../shared/text-Rules';

const optionalText = (max: number) => 
    z.string().trim().max(max, "too_long").regex(NO_CONTROL_CHARS, "invalid").optional();

export const batchSchema = z
    .object({
        name: z.string().trim().min(1, 'required').max(120, 'too_long').regex(NO_CONTROL_CHARS, "invalid"),
        subject: optionalText(120),
        standard: optionalText(60),
        timing: optionalText(120),
    })
    .strict();

export type BatchInput = z.infer<typeof batchSchema>;

const FIELDS = ['name', 'subject', 'standard', 'timing'] as const;
export type BatchField = (typeof FIELDS)[number];

const REASONS = ['required', 'too_long', 'invalid'] as const;
export type BatchReasons = (typeof REASONS)[number];

export type BatchErrorCode = `${BatchField}_${BatchReasons}`;

const blankToUndefined = (v: unknown) => 
    (typeof v === 'string' && v.trim() === '' ? undefined : v)

export type BatchParseResult = 
        { ok: true; data: BatchInput }
    | { ok: false; error: BatchErrorCode }

export const parseBatch = (raw: unknown) : BatchParseResult => {
    const input = 
        typeof raw === 'object' && raw !== null && !Array.isArray(raw)
        ? Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, k === 'name' ? v : blankToUndefined(v)]))
        : raw
    
    const result = batchSchema.safeParse(input);
    if(result.success) {
        const data = Object.fromEntries(Object.entries(result.data).filter(([, v]) => v !== undefined)) as BatchInput
        return { ok: true, data }
    }

    const issue = result.error?.issues[0];
    const field = issue?.path[0];
    const reason = REASONS.find((r) => r === issue?.message);
    const known = FIELDS.find((k) => k === field);
    return { ok: false, error: `${known ?? 'name'}_${known ? reason : 'invalid'}` as BatchErrorCode};
}


export type BatchFormError = 
    | { kind: 'field'; reason: BatchReasons; field: BatchField }
    | { kind: 'general'; code: 'not_allowed' | "unknown" }

export const parseBatchFormError = (value: unknown): BatchFormError | null => {
    const first = Array.isArray(value) ? value[0] : value
    if(first === 'not_allowed' || first === 'unknown') return { kind: 'general', code: first }

    for(const field of FIELDS) {
        for(const reason of REASONS) {
            if(first === `${field}_${reason}`) return { kind: 'field', reason, field }
        }
    }

    return null
}


export function batchDbErrorCode(error: { code?: string } | null | undefined): 'not_allowed' | 'unknown' {
  return error?.code === '42501' ? 'not_allowed' : 'unknown';
}