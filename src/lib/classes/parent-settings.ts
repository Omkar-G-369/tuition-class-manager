import { z } from 'zod';

export const parentDetailOptions = ['hidden', 'name_only', 'name_and_phone'] as const;
export const parentDetailSchema = z.enum(parentDetailOptions);
export function parseParentDetails(value: unknown) {
  const result = parentDetailSchema.safeParse(value);
  return result.success ? result.data : null;
}
