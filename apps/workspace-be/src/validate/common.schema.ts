import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
export const timestampSchema = z.number().int().nonnegative();
export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(100);
export const descriptionSchema = z
  .string()
  .trim()
  .min(1, "Description is required")
  .max(1000);
