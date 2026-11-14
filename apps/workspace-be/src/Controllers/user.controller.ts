import type { Request, Response } from "express";
import {
  changeUserName,
  getUserById,
  getUserTasks,
  updateUserAvatar,
} from "../Services/user.service.js";
import { getCurrentUser } from "../middleware/auth.middleware.js";
import { isObjectId } from "../middleware/project-access.middleware.js";
import projectModel from "../Models/project.model.js";

/**
 * Retrieve user information by user ID.
 * @route GET /api/user/:id
 * @param {Request} req - Express request object containing the user ID in params.
 * @param {Response} res - Express response object.
 * @returns {Promise<Response>} Returns user data if found, or an error response.
 */
export const getUserController = async (req: Request, res: Response) => {
  try {
    const currentUser = getCurrentUser(req);
    const { id } = req.params;

    if (!isObjectId(id)) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    const canView =
      currentUser._id.equals(id) ||
      (await projectModel.exists({
        participants: { $all: [currentUser._id, id] },
      }));

    if (!canView) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    const user = await getUserById((id as string) || "");
    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Error fetching user:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Update the display name of a user.
 * @route PATCH /api/user/change_name/:userId
 * @param {Request} req - Express request object with userId param and newName in body.
 * @param {Response} res - Express response object.
 * @returns {Promise<Response>} Returns updated user data or an error message.
 */
export const changeUserNameController = async (req: Request, res: Response) => {
  try {
    const user = getCurrentUser(req);
    const userId = user._id.toString();
    const { newName } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Invalid param" });
    }

    const data = await changeUserName(userId, newName);
    if (!data.user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ user: data.user, message: data.message });
  } catch (error) {
    console.error("Error changing user name:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Fetch all tasks assigned to a given user.
 * @route GET /api/user/get-task/:userId
 * @param {Request} req - Express request object with userId in params.
 * @param {Response} res - Express response object.
 * @returns {Promise<Response>} Returns task list or an error response.
 */
export const getUserTasksController = async (req: Request, res: Response) => {
  try {
    const user = getCurrentUser(req);
    const userId = user._id.toString();

    if (!userId) {
      return res.status(400).json({ message: "No userId provided" });
    }

    const result = await getUserTasks(userId);
    res.status(result.status).json({ tasks: result.tasks });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error fetching user tasks", error: error.message });
  }
};

/**
 * Upload and update the user's profile avatar.
 * @route POST /api/user/change-avatar
 * @param {Request} req - Express request object containing multipart/form-data with userId and image file.
 * @param {Response} res - Express response object.
 * @returns {Promise<Response>} Returns updated user data or error information.
 */
export const updateUserAvatarController = async (
  req: Request,
  res: Response,
) => {
  try {
    const user = getCurrentUser(req);
    const userId = user._id.toString();
    const file = req.file;

    if (!file) return res.status(400).json({ message: "No file uploaded" });
    if (!userId) return res.status(400).json({ message: "User ID required" });

    const uploadData = {
      buffer: file.buffer,
      mimeType: file.mimetype,
      originalName: file.originalname,
      size: file.size,
    };

    if (uploadData.size > 5 * 1024 * 1024) {
      // Limit file size to 5MB
      return res.status(400).json({ message: "File size exceeds 5MB limit" });
    } else if (
      !["image/jpeg", "image/png", "image/jpg"].includes(uploadData.mimeType)
    ) {
      // Validate file type
      return res.status(400).json({
        message: "Invalid file type. Only JPEG, JPG, and PNG are allowed.",
      });
    }

    const updatedUser = await updateUserAvatar(userId, uploadData);

    return res.status(200).json({
      message: "Avatar updated successfully",
      user: updatedUser,
    });
  } catch (error: any) {
    return res.status(error.status || 500).json({
      message: error.message || "Internal Server Error",
    });
  }
};
