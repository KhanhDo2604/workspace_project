import { Router } from "express";
import {
  changeUserNameController,
  getUserController,
  getUserTasksController,
  updateUserAvatarController,
} from "../Controllers/user.controller.js";

import { validateBody } from "../middleware/validate.middleware.js";
import { changeNameSchema } from "../validate/user.schema.js";
import { uploadAvatar } from "../middleware/upload.middleware.js";

const userRouter = Router();

userRouter.get("/get-task", getUserTasksController);
userRouter.put(
  "/change_name",
  validateBody(changeNameSchema),
  changeUserNameController,
);
userRouter.post("/change-avatar", uploadAvatar, updateUserAvatarController);
userRouter.get("/:id", getUserController);

export default userRouter;
