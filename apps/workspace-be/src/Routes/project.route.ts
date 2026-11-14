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

const projectRouter = Router();

projectRouter.get("/user", getAllProjectsController);
projectRouter.get("/get-meetings", getProjectMeetingsByUserIdController);
projectRouter.post("/create", createProjectController);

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
  createTaskController,
);
projectRouter.post(
  "/create-meeting",
  requireProjectAccess(fromBody("projectId")),
  createMeetingController,
);

projectRouter.put(
  "/update/:projectId",
  requireProjectAccess(fromParam("projectId"), "host"),
  updateProjectController,
);

projectRouter.put(
  "/update-task/:taskId",
  requireProjectAccess(fromTask("taskId"), "member"),
  updateTaskController,
);

projectRouter.put(
  "/update-status/:taskId",
  requireProjectAccess(fromTask("taskId"), "member"),
  updateTaskStatusController,
);

projectRouter.put(
  "/update-meeting/:meetingId",
  requireProjectAccess(fromMeeting("meetingId"), "member"),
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
  addMemberToProjectController,
);
projectRouter.put(
  "/remove-member",
  requireProjectAccess(fromBody("projectId"), "host"),
  removeMemberFromProjectController,
);

export default projectRouter;
