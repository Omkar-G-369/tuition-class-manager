import { z } from "zod";

export const authCallbackParamsSchema = z
    .object({
        code: z
            .string()
            .min(8)
            .max(2048)
            .regex(/^[A-Za-z0-9._~-]+$/)
    });

export const parseAuthCode = (value: unknown): string | null => {
    const result = authCallbackParamsSchema.safeParse({ code: value})
    return result.success ? result.data.code : null;
}