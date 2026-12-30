import { z } from 'zod';
import { safeNextPath } from './safe-redirect';

const PUBLIC_PATHS: ReadonlySet<string> = new Set([
    '/',
    '/login',
    '/privacy',
    '/auth/callback',
    '/join'
]);

export function isPublicPath(pathname: string): boolean {
    return PUBLIC_PATHS.has(pathname)
};

export function loginRedirectPath(pathname: string): string {
    return `/login?next=${encodeURIComponent(safeNextPath(pathname))}`
}

const SignOutScopeSchema = z.enum(['local', 'global']);
export type SignOutScope = z.infer<typeof SignOutScopeSchema>;

export function parseSignOutScope(value: unknown) : SignOutScope {
    const result = SignOutScopeSchema.safeParse(value);

    return result.success ? result.data : 'local'
}