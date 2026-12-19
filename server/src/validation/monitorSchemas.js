import { z } from "zod";

const httpUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL must be at most 2048 characters")
  .refine((u) => {
    try {
      return ["http:", "https:"].includes(new URL(u).protocol);
    } catch {
      return false;
    }
  }, "URL must start with http:// or https://");

const intervalMinutesSchema = z
  .number()
  .refine((v) => [1, 5, 15].includes(v), "intervalMinutes must be 1, 5, or 15");

export const createMonitorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  url: httpUrlSchema,
  intervalMinutes: intervalMinutesSchema.default(5),
  isPaused: z.boolean().default(false),
});

export const updateMonitorSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(80).optional(),
    url: httpUrlSchema.optional(),
    intervalMinutes: intervalMinutesSchema.optional(),
    isPaused: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");

export const idParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id"),
});
