import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import projectModel, { type ProjectDocument } from "../Models/project.model.js";
import taskModel from "../Models/task.model.js";
import { getCurrentUser } from "./auth.middleware.js";
import meetingModel from "../Models/meeting.model.js";
import { userInfo } from "os";

declare global {
  namespace Express {
    interface Request {
      project?: ProjectDocument;
    }
  }
}

type ProjectIdResolver = (req: Request) => Promise<string | null | undefined>;
type ProjectRole = "member" | "host";

export const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && mongoose.isObjectIdOrHexString(value);

export const isProjectMember = (
  project: ProjectDocument,
  userId: mongoose.Types.ObjectId | string,
): boolean => {
  return (
    project.host.equals(userId) ||
    project.participants.some((id) => id.equals(userId))
  );
};

export const isMemberOfProject = async (
  userId: string,
  projectId: unknown,
): Promise<boolean> => {
  if (!isObjectId(projectId)) {
    return false;
  }

  const project = await projectModel.exists({
    _id: projectId,
    $or: [{ host: userId }, { participants: userId }],
  });

  return project !== null;
};

export const areProjectMembers = (
  project: ProjectDocument,
  userIds: unknown,
): boolean =>
  Array.isArray(userIds) &&
  userIds.every((id) => isObjectId(id) && isProjectMember(project, id));

export const getProject = (req: Request): ProjectDocument => {
  if (!req.project) {
    throw new Error(
      "requireProjectAccess middleware is not applied to this route",
    );
  }
  return req.project;
};

export const fromParam =
  (name: string): ProjectIdResolver =>
  async (req) =>
    req.params[name];

export const fromBody =
  (name: string): ProjectIdResolver =>
  async (req) =>
    req.body?.[name];

export const fromTask =
  (param = "taskId"): ProjectIdResolver =>
  async (req) => {
    const taskId = req.params[param];
    if (!isObjectId(taskId)) return null;

    const task = await taskModel.findById(taskId).select("project").lean();
    return task?.project?.toString();
  };

export const fromMeeting =
  (param = "meetingId"): ProjectIdResolver =>
  async (req) => {
    const meetingId = req.params[param];
    if (!isObjectId(meetingId)) return null;

    const meeting = await meetingModel
      .findById(meetingId)
      .select("project")
      .lean();
    return meeting?.projectId?.toString();
  };

export const requireProjectAccess =
  (resolve: ProjectIdResolver, role: ProjectRole = "member") =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const projectId = await resolve(req);

    if (!isObjectId(projectId)) {
      res.status(404).json({ message: "Project not found" });
      return;
    }

    const project = await projectModel.findById(projectId);
    const userId = getCurrentUser(req)._id;

    const isHost = project?.host.equals(userId) ?? false;
    const isMember =
      isHost ||
      (project?.participants.some((id) => id.equals(userId)) ?? false);

    if (!project || !isMember) {
      res.status(404).json({ message: "Project not found" });
      return;
    }

    if (role === "host" && !isHost) {
      res
        .status(403)
        .json({ message: "Only the project host can perform this action" });
      return;
    }

    req.project = project;
    next();
  };
