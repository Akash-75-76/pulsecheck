import { z } from "zod";

export const updateIncidentSchema = z
  .object({
    rootCause: z.string().trim().max(1000, "Root cause must be at most 1000 characters").optional(),
    resolutionNotes: z
      .string()
      .trim()
      .max(1000, "Resolution notes must be at most 1000 characters")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");
