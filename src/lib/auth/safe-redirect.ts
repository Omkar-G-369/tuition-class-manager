// Open-redirect protection. The "next" value comes from the URL, so it is untrusted.
// Rule: only an exact match against this allowlist is ever used. Everything else becomes DEFAULT_NEXT.
// Add new screens here deliberately. Never accept a prefix, a pattern or a full URL.

import { string } from "zod";


export const DEFAULT_NEXT = '/app';

const ALLOWED_PATHS: ReadonlySet<string> = new Set([
    '/app',
    '/app/new-class',
    '/app/attendance',
    '/app/fees',
    '/app/homework',
    '/app/more',
]);


const SAFE_CHARS = /^[a-zA-Z0-9/_-]+$/;
const MAX_LENGTH =  100;

export function safeNextPath (input: unknown) : string {
    if(typeof input !== 'string') return DEFAULT_NEXT;
    if(input.length === 0 || input.length > MAX_LENGTH) return DEFAULT_NEXT;
    if(!SAFE_CHARS.test(input)) return DEFAULT_NEXT;
    if(!input.startsWith('/') || input.startsWith('//')) return DEFAULT_NEXT;

    const normalised = input.length > 1 && input.endsWith('/') 
        ? input.slice(0, -1)
        : input
    return ALLOWED_PATHS.has(normalised) ? normalised : DEFAULT_NEXT;
}


export function redirectTarget(siteOrigin: string, next: unknown) : string {
    const origin = new URL(siteOrigin).origin;
    const target = new URL(safeNextPath(next), origin);

    if(target.origin !== origin) throw new Error('redirect origin mismatch');

    return target.toString();
}

export function authCallbackUrl(siteOrigin: string, next: unknown) : string {
    const origin = new URL(siteOrigin).origin;

    return `${origin}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`;
    // return `${origin}/app/new-class`
}