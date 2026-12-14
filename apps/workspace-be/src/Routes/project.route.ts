import { Router } from "express";
import {
  addMemberToProjectController,
  createMeetingController,
  createProjectController,
  createTaskController,
  deleteMeetingController,
  deleteProjectController,
  deleteTaskController,
  getAllProjectsController,
  getChatInProjectController,
  getProjectMeetingsByUserIdController,
  getProjectMeetingsController,
  getProjectTasksController,
  removeMemberFromProjectController,
  updateMeetingController,
  updateProjectController,
  updateTaskController,
  updateTaskStatusController,
} from "../Controllers/project.controller.js";
import {
  fromBody,
  fromMeeting,
  fromParam,
  fromTask,
  requireProjectAccess,
} from "../middleware/project-access.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from "../validate/task.schema.js";
import {
  addMemberSchema,
  createProjectSchema,
  removeMemberSchema,
  updateProjectSchema,
} from "../validate/project.schema.js";
import {
  createMeetingSchema,
  updateMeetingSchema,
} from "../validate/meeting.schema.js";

const projectRouter = Router();

projectRouter.get("/user", getAllProjectsController);
projectRouter.get("/get-meetings", getProjectMeetingsByUserIdController);
projectRouter.post(
  "/create",
  validateBody(createProjectSchema),
  createProjectController,
);

projectRouter.get(
  "/get-chat/:projectId",
  requireProjectAccess(fromParam("projectId")),
  getChatInProjectController,
);
projectRouter.get(
  "/get-task/:projectId",
  requireProjectAccess(fromParam("projectId")),
  getProjectTasksController,
);
projectRouter.get(
  "/get-meetings-project/:projectId",
  requireProjectAccess(fromParam("projectId")),
  getProjectMeetingsController,
);
projectRouter.post(
  "/create-task/:project",
  requireProjectAccess(fromParam("project")),
  validateBody(createTaskSchema),
  createTaskController,
);
projectRouter.post(
  "/create-meeting",
  requireProjectAccess(fromBody("projectId")),
  validateBody(createMeetingSchema),
  createMeetingController,
);

projectRouter.put(
  "/update/:projectId",
  requireProjectAccess(fromParam("projectId"), "host"),
  validateBody(updateProjectSchema),
  updateProjectController,
);

projectRouter.put(
  "/update-task/:taskId",
  requireProjectAccess(fromTask("taskId")),
  validateBody(updateTaskSchema),
  updateTaskController,
);

projectRouter.put(
  "/update-status/:taskId",
  requireProjectAccess(fromTask("taskId")),
  validateBody(updateTaskStatusSchema),
  updateTaskStatusController,
);

projectRouter.put(
  "/update-meeting/:meetingId",
  requireProjectAccess(fromMeeting("meetingId"), "member"),
  validateBody(updateMeetingSchema),
  updateMeetingController,
);

projectRouter.delete(
  "/delete/:projectId",
  requireProjectAccess(fromParam("projectId"), "host"),
  deleteProjectController,
);

projectRouter.delete(
  "/delete-task/:taskId",
  requireProjectAccess(fromTask("taskId"), "member"),
  deleteTaskController,
);

projectRouter.delete(
  "/delete-meeting/:meetingId",
  requireProjectAccess(fromMeeting("meetingId"), "member"),
  deleteMeetingController,
);

projectRouter.put(
  "/add-member",
  requireProjectAccess(fromBody("projectId"), "host"),
  validateBody(addMemberSchema),
  addMemberToProjectController,
);
projectRouter.put(
  "/remove-member",
  requireProjectAccess(fromBody("projectId"), "host"),
  validateBody(removeMemberSchema),
  removeMemberFromProjectController,
);

export default projectRouter;
