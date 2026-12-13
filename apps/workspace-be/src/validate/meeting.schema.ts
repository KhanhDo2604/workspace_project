import { z } from "zod";
import {
  objectIdSchema,
  timestampSchema,
  titleSchema,
} from "./common.schema.js";

const meetingFields = z.object({
  title: titleSchema,
  startTime: timestampSchema,
  endTime: timestampSchema,
  participants: z
    .array(objectIdSchema)
    .min(1, "At least one participant is required"),
});

const endAfterStart = (data: {
  startTime?: number | undefined;
  endTime?: number | undefined;
}) =>
  data.startTime === undefined ||
  data.endTime === undefined ||
  data.endTime > data.startTime;

const endAfterStartIssue = {
  message: "End time must be after start time",
  path: ["endTime"],
};

export const createMeetingSchema = meetingFields.refine(
  endAfterStart,
  endAfterStartIssue,
);

export const updateMeetingSchema = meetingFields
  .partial()
  .refine(endAfterStart, endAfterStartIssue);

export type CreateMeetingInput = z.infer<typeof createMeetingSchema>;
export type UpdateMeetingInput = z.infer<typeof updateMeetingSchema>;
