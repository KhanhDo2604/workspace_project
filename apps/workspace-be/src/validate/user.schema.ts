import { z } from "zod";

export const changeNameSchema = z.object({
  newName: z.string().trim().min(1, "Name is required").max(50),
});

export type ChangeNameInput = z.infer<typeof changeNameSchema>;
