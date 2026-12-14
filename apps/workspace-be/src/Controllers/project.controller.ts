import type { Request, Response } from "express";
import { getChatInProject } from "../Services/chat.service.js";
import {
  addMemberToProject,
  createMeeting,
  createProject,
  createTask,
  deleteMeeting,
  deleteProject,
  deleteTask,
  disconnectMemberSockets,
  getAllProject,
  getProjectMeetings,
  getProjectMeetingsByUserId,
  getProjectTasks,
  removeMemberFromProject,
  updateMeeting,
  updateProject,
  updateTask,
  updateTaskStatus,
} from "../Services/project.service.js";
import { getCurrentUser } from "../middleware/auth.middleware.js";
import {
  areProjectMembers,
  getProject,
} from "../middleware/project-access.middleware.js";
import { HttpError } from "../utils/http-error.js";
import type {
  AddMemberInput,
  CreateProjectInput,
  RemoveMemberInput,
  UpdateProjectInput,
} from "../validate/project.schema.js";
import type {
  CreateTaskInput,
  UpdateTaskInput,
  UpdateTaskStatusInput,
} from "../validate/task.schema.js";
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
} from "../validate/meeting.schema.js";

const currentUserId = (req: Request) => getCurrentUser(req)._id.toString();
const currentProjectId = (req: Request) => getProject(req)._id.toString();
const param = (req: Request, name: string) => req.params[name] as string;

const assertProjectMembers = (
  req: Request,
  userIds: string[] | undefined,
  label: string,
) => {
  if (userIds && !areProjectMembers(getProject(req), userIds)) {
    throw new HttpError(400, `All ${label} must be project members`);
  }
};

export const getAllProjectsController = async (req: Request, res: Response) => {
  const projects = await getAllProject(currentUserId(req));
  res.json({ message: "Success", projects });
};

export const getChatInProjectController = async (
  req: Request,
  res: Response,
) => {
  const chat = await getChatInProject(currentProjectId(req));
  res.json({ message: "Success", chat });
};

export const createProjectController = async (req: Request, res: Response) => {
  const { title, description, color } = req.body as CreateProjectInput;
  const project = await createProject(
    currentUserId(req),
    description,
    title,
    color,
  );
  res.status(201).json({ message: "Create project successfully", project });
};

export const updateProjectController = async (req: Request, res: Response) => {
  const { title, description } = req.body as UpdateProjectInput;
  const project = await updateProject(
    currentProjectId(req),
    title,
    description,
  );
  res.json({ message: "Project updated", project });
};

export const deleteProjectController = async (req: Request, res: Response) => {
  const projectId = currentProjectId(req);
  await deleteProject(projectId);
  res.json({ message: "Project deleted successfully", projectId });
};

export const addMemberToProjectController = async (
  req: Request,
  res: Response,
) => {
  const { email } = req.body as AddMemberInput;
  const { project, user } = await addMemberToProject(
    currentProjectId(req),
    email,
  );
  res.json({ message: "Member added successfully", project, user });
};

export const removeMemberFromProjectController = async (
  req: Request,
  res: Response,
) => {
  const projectId = currentProjectId(req);
  const { memberId } = req.body as RemoveMemberInput;

  if (getProject(req).host.equals(memberId)) {
    throw new HttpError(400, "The project host cannot be removed");
  }

  const project = await removeMemberFromProject(projectId, memberId);
  await disconnectMemberSockets(projectId, memberId);
  res.json({ message: "Member removed successfully", project });
};

export const getProjectTasksController = async (
  req: Request,
  res: Response,
) => {
  const tasks = await getProjectTasks(currentProjectId(req));
  res.json({ tasks });
};

export const createTaskController = async (req: Request, res: Response) => {
  const body = req.body as CreateTaskInput;
  assertProjectMembers(req, body.userIds, "assignees");

  const task = await createTask(
    body.userIds,
    currentProjectId(req),
    body.title,
    body.description,
    body.startDay,
    body.dueDay,
    body.types,
  );
  res.status(201).json({ message: "Create a new task", task });
};

export const updateTaskController = async (req: Request, res: Response) => {
  const body = req.body as UpdateTaskInput;
  assertProjectMembers(req, body.userIds, "assignees");

  const task = await updateTask(param(req, "taskId"), body);
  res.json({ message: "Task updated", task });
};

export const updateTaskStatusController = async (
  req: Request,
  res: Response,
) => {
  const { status } = req.body as UpdateTaskStatusInput;
  await updateTaskStatus(param(req, "taskId"), status);
  res.json({ message: "Task status updated" });
};

export const deleteTaskController = async (req: Request, res: Response) => {
  const taskId = param(req, "taskId");
  await deleteTask(taskId);
  res.json({ message: "Task deleted successfully", taskId });
};

export const createMeetingController = async (req: Request, res: Response) => {
  const body = req.body as CreateMeetingInput;
  assertProjectMembers(req, body.participants, "participants");

  const meeting = await createMeeting(
    currentProjectId(req),
    body,
    currentUserId(req),
  );
  res.status(201).json({ message: "Meeting created", meeting });
};

export const updateMeetingController = async (req: Request, res: Response) => {
  const body = req.body as UpdateMeetingInput;
  assertProjectMembers(req, body.participants, "participants");

  const meeting = await updateMeeting(param(req, "meetingId"), body);
  res.json({ message: "Meeting updated", meeting });
};

export const deleteMeetingController = async (req: Request, res: Response) => {
  const meetingId = param(req, "meetingId");
  await deleteMeeting(meetingId);
  res.json({ message: "Meeting deleted successfully", meetingId });
};

export const getProjectMeetingsByUserIdController = async (
  req: Request,
  res: Response,
) => {
  const meetings = await getProjectMeetingsByUserId(currentUserId(req));
  res.json({ meetings });
};

export const getProjectMeetingsController = async (
  req: Request,
  res: Response,
) => {
  const meetings = await getProjectMeetings(currentProjectId(req));
  res.json({ meetings });
};
