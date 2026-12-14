import type { Request, Response } from "express";
import { fileTypeFromBuffer } from "file-type";
import projectModel from "../Models/project.model.js";
import {
  changeUserName,
  getUserById,
  getUserTasks,
  updateUserAvatar,
} from "../Services/user.service.js";
import { getCurrentUser } from "../middleware/auth.middleware.js";
import { isObjectId } from "../middleware/project-access.middleware.js";
import { ALLOWED_AVATAR_TYPES } from "../middleware/upload.middleware.js";
import { HttpError } from "../utils/http-error.js";
import type { ChangeNameInput } from "../validate/user.schema.js";

export const getUserController = async (req: Request, res: Response) => {
  const currentUser = getCurrentUser(req);
  const { id } = req.params;
  if (!isObjectId(id)) throw new HttpError(404, "User not found");

  const canView =
    currentUser._id.equals(id) ||
    (await projectModel.exists({
      participants: { $all: [currentUser._id, id] },
    }));

  const user = canView ? await getUserById(id) : null;
  if (!user) throw new HttpError(404, "User not found");

  res.json(user);
};

export const changeUserNameController = async (req: Request, res: Response) => {
  const { newName } = req.body as ChangeNameInput;
  const user = await changeUserName(
    getCurrentUser(req)._id.toString(),
    newName,
  );
  res.json({ user, message: "Update successfully" });
};

export const getUserTasksController = async (req: Request, res: Response) => {
  const tasks = await getUserTasks(getCurrentUser(req)._id.toString());
  res.json({ tasks });
};

export const updateUserAvatarController = async (
  req: Request,
  res: Response,
) => {
  const file = req.file;
  if (!file) throw new HttpError(400, "No file uploaded");

  const detected = await fileTypeFromBuffer(file.buffer);
  if (!detected || !ALLOWED_AVATAR_TYPES.has(detected.mime)) {
    throw new HttpError(400, "File content is not a supported image");
  }

  const user = await updateUserAvatar(getCurrentUser(req)._id.toString(), {
    buffer: file.buffer,
    mimeType: detected.mime,
    originalName: file.originalname,
    size: file.size,
  });
  res.json({ message: "Avatar updated successfully", user });
};
