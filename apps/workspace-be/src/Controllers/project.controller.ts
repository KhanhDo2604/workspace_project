import type { Request, Response } from "express";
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
import { getChatInProject } from "../Services/chat.service.js";
import { getCurrentUser } from "../middleware/auth.middleware.js";
import {
  areProjectMembers,
  getProject,
} from "../middleware/project-access.middleware.js";
import type {
  CreateTaskInput,
  UpdateTaskInput,
  UpdateTaskStatusInput,
} from "../validate/task.schema.js";
import type {
  AddMemberInput,
  CreateProjectInput,
  RemoveMemberInput,
  UpdateProjectInput,
} from "../validate/project.schema.js";
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
} from "../validate/meeting.schema.js";

/**
 * Get all projects belonging to a specific user.
 * @route   GET /api/project/user
 */
export const getAllProjectsController = async (req: Request, res: Response) => {
  const user = getCurrentUser(req);
  const projects = await getAllProject(user._id.toString());

  res.status(200).json({ message: "Success", projects });
};

/**
 * Retrieve chat messages belonging to a specific project.
 * @route   GET /api/project/get-chat/:projectId
 */
export const getChatInProjectController = async (
  req: Request,
  res: Response,
) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({ message: "No projectId provided" });
    }

    const chat = await getChatInProject(projectId as string);
    res.status(200).json({ message: "Success", chat });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error fetching chat", error: error.message });
  }
};

/**
 * Create a new project and associate it with a user.
 * @route   POST /api/project/create
 */
export const createProjectController = async (req: Request, res: Response) => {
  try {
    const user = getCurrentUser(req);
    const { description, title, color } = req.body as CreateProjectInput;

    const result = await createProject(
      user._id.toString(),
      description,
      title,
      color,
    );
    res.json({ message: result.message, project: result.project });
  } catch (error: any) {
    res
      .status(500)
      .json({ message: "Error creating project", error: error.message });
  }
};

/**
 * Update an existing project’s information.
 * @route   PUT /api/project/update/:projectId
 */
export const updateProjectController = async (req: Request, res: Response) => {
  try {
    const project = getProject(req);
    const { title, description } = req.body as UpdateProjectInput;

    const result = await updateProject(
      project._id.toString(),
      title,
      description,
    );
    res
      .status(result.status)
      .json({ message: "Project updated", project: result.project });
  } catch (error: any) {
    res
      .status(500)
      .json({ message: "Error updating project", error: error.message });
  }
};

/**
 * Delete an existing project by ID.
 * @route   DELETE /api/project/delete/:projectId
 */
export const deleteProjectController = async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({ message: "No projectId provided" });
    }

    const result = await deleteProject(projectId as string);
    res
      .status(result.status)
      .json({ message: result.message, projectId: result.projectId });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error deleting project", error: error.message });
  }
};

/**
 * Add a new member to a project using their email address.
 * @route   PUT /api/project/add-member
 */
export const addMemberToProjectController = async (
  req: Request,
  res: Response,
) => {
  try {
    const project = getProject(req);
    const { email } = req.body as AddMemberInput;

    const result = await addMemberToProject(project._id.toString(), email);
    res.status(result.status).json({
      message: result.message,
      project: result.project,
      user: result.user,
    });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error adding member", error: error.message });
  }
};

/**
 * Remove a member from a project.
 * @route PUT /api/project/remove-member
 */
export const removeMemberFromProjectController = async (
  req: Request,
  res: Response,
) => {
  try {
    const project = getProject(req);
    const { memberId } = req.body as RemoveMemberInput;

    if (project.host.equals(memberId)) {
      res.status(400).json({ message: "The project host cannot be removed" });
      return;
    }

    const result = await removeMemberFromProject(
      project._id.toString(),
      memberId,
    );

    if (result.status === 200) {
      await disconnectMemberSockets(project._id.toString(), memberId);
    }

    res
      .status(result.status)
      .json({ message: result.message, project: result.project });
  } catch (error: any) {
    res
      .status(500)
      .json({ message: "Error removing member", error: error.message });
  }
};

// Task
/**
 * Retrieve all tasks associated with a project.
 * @route GET /api/project/get-task/:projectId
 */
export const getProjectTasksController = async (
  req: Request,
  res: Response,
) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({ message: "No projectId provided" });
    }

    const result = await getProjectTasks(projectId as string);

    res.status(result.status).json({ tasks: result.tasks });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error fetching project tasks", error: error.message });
  }
};

/**
 * Create a new task within a project.
 * @route POST /api/project/create-task/:project
 */
export const createTaskController = async (req: Request, res: Response) => {
  try {
    const project = getProject(req);
    const body = req.body as CreateTaskInput;

    if (!areProjectMembers(project, body.userIds)) {
      res
        .status(400)
        .json({ message: "All assignees must be project members" });
      return;
    }

    const result = await createTask(
      body.userIds,
      project._id.toString(),
      body.title,
      body.description,
      body.startDay,
      body.dueDay,
      body.types,
    );

    res
      .status(result.status)
      .json({ message: "Create a new task", task: result.task });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error creating task", error: error.message });
  }
};

/**
 * Update an existing task.
 * @route PUT /api/project/update-task/:taskId
 */
export const updateTaskController = async (req: Request, res: Response) => {
  try {
    const project = getProject(req);
    const taskId = req.params.taskId as string;
    const body = req.body as UpdateTaskInput;

    if (
      body.userIds !== undefined &&
      !areProjectMembers(project, body.userIds)
    ) {
      res
        .status(400)
        .json({ message: "All assignees must be project members" });
      return;
    }

    const result = await updateTask(taskId, body);

    res
      .status(result.status)
      .json({ message: "Task updated", task: result.task });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error updating task", error: error.message });
  }
};

/**
 * Delete a specific task by ID.
 * @route DELETE /api/project/delete-task/:taskId
 */
export const deleteTaskController = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    if (!taskId) {
      return res.status(400).json({ message: "No taskId provided" });
    }

    const result = await deleteTask(taskId as string);
    res
      .status(result.status)
      .json({ message: result.message, taskId: result.taskId });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error deleting task", error: error.message });
  }
};

/**
 * Update only the status of a specific task.
 * @route PUT /api/project/update-status/:taskId
 */
export const updateTaskStatusController = async (
  req: Request,
  res: Response,
) => {
  try {
    const taskId = req.params.taskId as string;
    const { status } = req.body as UpdateTaskStatusInput;

    const result = await updateTaskStatus(taskId, status);
    res.status(result.status).json({ message: "Task status updated" });
  } catch (error) {
    console.error("Error in updateTaskStatusController:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Meeting
/**
 * Create a new meeting for a project.
 * @route POST /api/project/create-meeting
 */
export const createMeetingController = async (req: Request, res: Response) => {
  try {
    const user = getCurrentUser(req);
    const project = getProject(req);
    const body = req.body as CreateMeetingInput;

    if (!areProjectMembers(project, body.participants)) {
      res
        .status(400)
        .json({ message: "All participants must be project members" });
      return;
    }

    const result = await createMeeting(
      project._id.toString(),
      body,
      user._id.toString(),
    );

    res
      .status(result.status)
      .json({ message: "Meeting created", meeting: result.meeting });
  } catch (error: any) {
    res
      .status(500)
      .json({ message: "Error creating meeting", error: error.message });
  }
};

/**
 * Update details of an existing meeting.
 * @route PUT /api/project/update-meeting/:meetingId
 */
export const updateMeetingController = async (req: Request, res: Response) => {
  try {
    const project = getProject(req);
    const meetingId = req.params.meetingId as string;
    const body = req.body as UpdateMeetingInput;

    if (
      body.participants !== undefined &&
      !areProjectMembers(project, body.participants)
    ) {
      res
        .status(400)
        .json({ message: "All participants must be project members" });
      return;
    }

    const result = await updateMeeting(meetingId, body);

    res
      .status(result.status)
      .json({ message: "Meeting updated", meeting: result.meeting });
  } catch (error: any) {
    res
      .status(500)
      .json({ message: "Error updating meeting", error: error.message });
  }
};

/**
 * Delete a meeting by ID.
 * @route DELETE /api/project/delete-meeting/:meetingId
 */
export const deleteMeetingController = async (req: Request, res: Response) => {
  try {
    const { meetingId } = req.params as { meetingId: string };
    const result = await deleteMeeting(meetingId);

    res
      .status(result.status)
      .json({ message: result.message, meetingId: result.meetingId });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error deleting meeting", error: error.message });
  }
};

/**
 * Get all meetings associated with a user.
 * @route GET /api/project/get-meetings
 */
export const getProjectMeetingsByUserIdController = async (
  req: Request,
  res: Response,
) => {
  try {
    const user = getCurrentUser(req);
    const userId = user._id.toString();

    if (!userId) {
      return res.status(400).json({ message: "No userId provided" });
    }

    const result = await getProjectMeetingsByUserId(userId);

    if (result.status === 404) {
      return res.status(200).json({ meetings: [] });
    }

    res.status(result.status).json({ meetings: result.meetings });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error fetching meetings", error: error.message });
  }
};

/**
 * Get all meetings for a specific project.
 * @route GET /api/project/get-meetings-project/:projectId
 */
export const getProjectMeetingsController = async (
  req: Request,
  res: Response,
) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({ message: "No projectId provided" });
    }

    const result = await getProjectMeetings(projectId as string);

    if (result.status === 404) {
      return res.status(200).json({ meetings: [] });
    }

    res.status(result.status).json({ meetings: result.meetings });
  } catch (error: Error | any) {
    res
      .status(500)
      .json({ message: "Error fetching meetings", error: error.message });
  }
};
