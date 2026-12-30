import { NO_CONTROL_CHARS } from "../shared/text-Rules";
import { z } from "zod";

export const createClassSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "name_required")
      .max(120, "name_too_long")
      .regex(NO_CONTROL_CHARS, "name_invalid"),
  })
  .strict();

export type CreateClassInput = z.infer<typeof createClassSchema>;
export type FieldErrorCode = "name_required" | "name_too_long" | "name_invalid";
export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Partial<Record<"name" | "form", FieldErrorCode>> };

const NAME_CODES = new Set<string>([
  "name_required",
  "name_too_long",
  "name_invalid",
]);

export const parseCreateClass = (
  raw: unknown,
): ParseResult<CreateClassInput> => {
  const result = createClassSchema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };

  const errors: Partial<Record<"name" | "form", FieldErrorCode>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field === "name") {
      errors.name ??= NAME_CODES.has(issue.message)
        ? (issue.message as FieldErrorCode)
        : "name_invalid";
    } else errors.form ??= "name_invalid"; 
  }
  return { ok: false, errors };
};
