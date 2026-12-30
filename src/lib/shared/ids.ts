import { z } from 'zod';


export function parseUuid(value: unknown): string | null {
  const r = z.string().uuid().safeParse(value);
  return r.success ? r.data : null;
}