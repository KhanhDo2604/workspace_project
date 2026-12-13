import { z } from "zod";
import {
  descriptionSchema,
  objectIdSchema,
  titleSchema,
} from "./common.schema.js";

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex code such as #FF0000");

export const createProjectSchema = z.object({
  description: descriptionSchema,
  title: titleSchema,
  color: colorSchema.optional(),
});

export const updateProjectSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
});

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
});

export const removeMemberSchema = z.object({
  memberId: objectIdSchema,
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type RemoveMemberInput = z.infer<typeof removeMemberSchema>;
