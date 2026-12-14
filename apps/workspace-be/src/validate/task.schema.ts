import { z } from "zod";
import {
  descriptionSchema,
  objectIdSchema,
  timestampSchema,
  titleSchema,
} from "./common.schema.js";

const taskStatusSchema = z.number().int().min(0).max(3);

const taskFields = z.object({
  title: titleSchema,
  description: descriptionSchema,
  userIds: z.array(objectIdSchema).min(1, "At least one assignee is required"),
  startDay: timestampSchema,
  dueDay: timestampSchema,
  types: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
});

const dueNotBeforeStart = (data: {
  startDay?: number | undefined;
  dueDay?: number | undefined;
}) =>
  data.startDay === undefined ||
  data.dueDay === undefined ||
  data.dueDay >= data.startDay;

const dueNotBeforeStartIssue = {
  message: "Due day must not be before start day",
  path: ["dueDay"],
};

export const createTaskSchema = taskFields.refine(
  dueNotBeforeStart,
  dueNotBeforeStartIssue,
);

export const updateTaskSchema = taskFields
  .extend({ status: taskStatusSchema })
  .partial()
  .refine(dueNotBeforeStart, dueNotBeforeStartIssue);

export const updateTaskStatusSchema = z.object({ status: taskStatusSchema });

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>;
