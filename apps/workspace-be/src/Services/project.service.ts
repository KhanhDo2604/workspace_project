import mongoose from "mongoose";
import type { Server, Socket } from "socket.io";
import projectModel from "../Models/project.model.js";
import taskModel from "../Models/task.model.js";
import userModel from "../Models/user.model.js";
import meetingModel from "../Models/meeting.model.js";
import chatModel from "../Models/chat.model.js";
import { getIO } from "../utils/socket.js";
import { HttpError } from "../utils/http-error.js";
import {
  getSocketUser,
  withErrorHandling,
} from "../middleware/socket-auth.middleware.js";
import { isMemberOfProject } from "../middleware/project-access.middleware.js";
import {
  cancelMeetingStart,
  scheduleMeetingStart,
} from "./meeting-scheduler.js";
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
} from "../validate/meeting.schema.js";
import type { UpdateTaskInput } from "../validate/task.schema.js";

type RoomUser = {
  userName: string;
  avatar: string;
  isMicOn: boolean;
  isCamOn: boolean;
};

interface MeetingSession {
  roomId: string;
  peerId: string;
}

const roomUsers = new Map<string, Map<string, RoomUser>>();
const roomPeers = new Map<string, Map<string, string>>();
const whiteboards = new Map<string, string>();
const meetingStates: Record<string, boolean> = {};

const toObjectId = (id: string) => new mongoose.Types.ObjectId(id);
const notFound = (resource: string) =>
  new HttpError(404, `${resource} not found`);

const getMeetingSession = (socket: Socket) =>
  socket.data.meeting as MeetingSession | undefined;

const getSocketId = (roomId: string, peerId: unknown) =>
  typeof peerId === "string" ? roomPeers.get(roomId)?.get(peerId) : undefined;

function cleanupRoomIfEmpty(roomId: string) {
  if (!roomPeers.get(roomId)?.size) {
    roomPeers.delete(roomId);
    roomUsers.delete(roomId);
  }
}

export function registerWhiteboardHandlers(io: Server) {
  const nsp = io.of("/whiteboard");

  nsp.on("connection", (socket: Socket) => {
    socket.on(
      "join-whiteboard",
      withErrorHandling(async (roomId: unknown) => {
        const user = getSocketUser(socket);
        if (!(await isMemberOfProject(user.id, roomId))) return;

        const room = roomId as string;
        socket.data.whiteboardRoom = room;
        socket.join(room);

        const last = whiteboards.get(room);
        if (last) socket.emit("canvas-data", last);
      }),
    );

    socket.on("drawing-data", (data: unknown) => {
      const room = socket.data.whiteboardRoom as string | undefined;
      if (!room || typeof data !== "string") return;

      whiteboards.set(room, data);
      socket.to(room).emit("canvas-data", data);
    });

    socket.on("disconnecting", () => {
      const room = socket.data.whiteboardRoom as string | undefined;
      if (room && nsp.adapter.rooms.get(room)?.size === 1) {
        whiteboards.delete(room);
      }
    });
  });
}

export function registerMeetingHandlers(io: Server) {
  io.on("connection", (socket: Socket) => {
    socket.on(
      "join-room",
      withErrorHandling(
        async ({ roomId, peerId }: { roomId: unknown; peerId: unknown }) => {
          if (getMeetingSession(socket)) return;
          if (typeof peerId !== "string" || peerId.length > 64) return;

          const user = getSocketUser(socket);
          if (!(await isMemberOfProject(user.id, roomId))) return;

          const room = roomId as string;
          const peers = roomPeers.get(room) ?? new Map<string, string>();
          const users = roomUsers.get(room) ?? new Map<string, RoomUser>();
          if (peers.has(peerId)) return;

          const me: RoomUser = {
            userName: user.name,
            avatar: user.avatar,
            isMicOn: true,
            isCamOn: true,
          };

          peers.set(peerId, socket.id);
          users.set(peerId, me);
          roomPeers.set(room, peers);
          roomUsers.set(room, users);

          const session: MeetingSession = { roomId: room, peerId };
          socket.data.meeting = session;
          socket.join(room);

          const otherUsers = Array.from(users.entries())
            .filter(([pid]) => pid !== peerId)
            .map(([pid, info]) => ({ peerId: pid, ...info }));

          socket.emit("room-users", otherUsers);
          socket.to(room).emit("user-connected", { peerId, ...me });
        },
      ),
    );

    for (const event of ["offer", "answer", "candidate"] as const) {
      socket.on(event, (payload: Record<string, unknown> | undefined) => {
        const session = getMeetingSession(socket);
        if (!session || !payload) return;

        const target = getSocketId(session.roomId, payload.to);
        if (target) {
          io.to(target).emit(event, {
            from: session.peerId,
            [event]: payload[event],
          });
        }
      });
    }

    socket.on(
      "update-status",
      (payload: { isMicOn?: unknown; isCamOn?: unknown } = {}) => {
        const session = getMeetingSession(socket);
        if (!session) return;

        const roomUser = roomUsers.get(session.roomId)?.get(session.peerId);
        const changes: Partial<Pick<RoomUser, "isMicOn" | "isCamOn">> = {};
        if (typeof payload.isMicOn === "boolean")
          changes.isMicOn = payload.isMicOn;
        if (typeof payload.isCamOn === "boolean")
          changes.isCamOn = payload.isCamOn;

        if (roomUser) Object.assign(roomUser, changes);
        socket.to(session.roomId).emit("user-status-updated", {
          peerId: session.peerId,
          ...changes,
        });
      },
    );

    socket.on("disconnect", () => {
      const session = getMeetingSession(socket);
      if (!session) return;

      roomPeers.get(session.roomId)?.delete(session.peerId);
      roomUsers.get(session.roomId)?.delete(session.peerId);
      socket
        .to(session.roomId)
        .emit("user-disconnected", { peerId: session.peerId });
      cleanupRoomIfEmpty(session.roomId);
    });
  });
}

export const instantiateMeetingState = (io: Server) => {
  io.on("connection", (socket: Socket) => {
    socket.on(
      "join_project",
      withErrorHandling(async (projectId: unknown) => {
        const user = getSocketUser(socket);
        if (!(await isMemberOfProject(user.id, projectId))) return;

        const room = projectId as string;
        socket.join(room);
        socket.emit("meeting_state_update", meetingStates[room] || false);
      }),
    );

    socket.on("toggle_instant_meeting", (projectId: unknown) => {
      if (typeof projectId !== "string" || !socket.rooms.has(projectId)) return;

      meetingStates[projectId] = !meetingStates[projectId];
      io.to(projectId).emit("meeting_state_update", meetingStates[projectId]);
    });
  });
};

export const getAllProject = async (userId: string) =>
  projectModel
    .find({ participants: toObjectId(userId) })
    .populate("host", "name email _id")
    .populate("participants", "name email avatar _id");

export const addMemberToProject = async (projectId: string, email: string) => {
  const user = await userModel.findOne({ email }).select("name email avatar");
  if (!user) throw notFound("User");

  const project = await projectModel
    .findByIdAndUpdate(
      projectId,
      { $addToSet: { participants: user._id } },
      { new: true },
    )
    .populate("participants", "name email _id avatar");
  if (!project) throw notFound("Project");

  return { project, user };
};

export const removeMemberFromProject = async (
  projectId: string,
  memberId: string,
) => {
  const memberObjectId = toObjectId(memberId);

  const project = await projectModel.findByIdAndUpdate(
    projectId,
    { $pull: { participants: memberObjectId } },
    { new: true },
  );
  if (!project) throw notFound("Project");

  await Promise.all([
    taskModel.updateMany(
      { project: projectId },
      { $pull: { userIds: memberObjectId } },
    ),
    meetingModel.updateMany(
      { projectId },
      { $pull: { participants: memberObjectId } },
    ),
  ]);

  return project;
};

export const createProject = async (
  userId: string,
  description: string,
  title: string,
  color?: string,
) => {
  const project = await new projectModel({
    title,
    description,
    color,
    host: toObjectId(userId),
    participants: [toObjectId(userId)],
  }).save();

  await project.populate("host", "name email _id");
  await project.populate("participants", "name email avatar _id");
  return project;
};

export const updateProject = async (
  projectId: string,
  title: string,
  description: string,
) => {
  const project = await projectModel.findByIdAndUpdate(
    projectId,
    { title, description },
    { new: true },
  );
  if (!project) throw notFound("Project");
  return project;
};

export const deleteProject = async (projectId: string) => {
  const project = await projectModel.findByIdAndDelete(projectId);
  if (!project) throw notFound("Project");

  const meetings = await meetingModel.find({ projectId }).select("_id").lean();
  meetings.forEach((meeting) => cancelMeetingStart(meeting._id.toString()));

  await Promise.all([
    taskModel.deleteMany({ project: projectId }),
    meetingModel.deleteMany({ projectId }),
    chatModel.deleteMany({ projectId }),
  ]);
};

export const getProjectTasks = async (projectId: string) =>
  taskModel
    .find({ project: toObjectId(projectId) })
    .populate("userIds", "name email _id")
    .populate("project", "title description _id");

export const createTask = async (
  userIds: string[],
  project: string,
  title: string,
  description: string,
  startDay: number,
  dueDay: number,
  types: string[] = [],
) => {
  const task = await new taskModel({
    userIds: userIds.map(toObjectId),
    project: toObjectId(project),
    title,
    description,
    startDay,
    dueDay,
    types,
  }).save();

  await task.populate("userIds", "name email _id");
  return task;
};

export const updateTask = async (taskId: string, changes: UpdateTaskInput) => {
  const task = await taskModel.findByIdAndUpdate(
    taskId,
    { ...changes, userIds: changes.userIds?.map(toObjectId) },
    { new: true },
  );
  if (!task) throw notFound("Task");
  return task;
};

export const updateTaskStatus = async (taskId: string, status: number) => {
  const task = await taskModel.findByIdAndUpdate(
    taskId,
    { status },
    { new: true },
  );
  if (!task) throw notFound("Task");
  return task;
};

export const deleteTask = async (taskId: string) => {
  const result = await taskModel.deleteOne({ _id: taskId });
  if (result.deletedCount === 0) throw notFound("Task");
};

export const getProjectMeetingsByUserId = async (userId: string) =>
  meetingModel
    .find({ participants: toObjectId(userId) })
    .populate("participants", "name email avatar _id");

export const getProjectMeetings = async (projectId: string) =>
  meetingModel
    .find({ projectId: toObjectId(projectId) })
    .populate("participants", "name email avatar _id");

export const createMeeting = async (
  projectId: string,
  input: CreateMeetingInput,
  hostId: string,
) => {
  const meeting = await new meetingModel({
    projectId: toObjectId(projectId),
    title: input.title,
    startTime: input.startTime,
    endTime: input.endTime,
    participants: input.participants.map(toObjectId),
    host: toObjectId(hostId),
  }).save();

  await meeting.populate("participants", "name email avatar _id");
  scheduleMeetingStart(meeting);
  return meeting;
};

export const updateMeeting = async (
  meetingId: string,
  changes: UpdateMeetingInput,
) => {
  const meeting = await meetingModel
    .findByIdAndUpdate(
      meetingId,
      { ...changes, participants: changes.participants?.map(toObjectId) },
      { new: true },
    )
    .populate("participants", "name email avatar _id");
  if (!meeting) throw notFound("Meeting");

  scheduleMeetingStart(meeting);
  return meeting;
};

export const deleteMeeting = async (meetingId: string) => {
  const result = await meetingModel.deleteOne({ _id: meetingId });
  if (result.deletedCount === 0) throw notFound("Meeting");
  cancelMeetingStart(meetingId);
};

export const disconnectMemberSockets = async (
  projectId: string,
  memberId: string,
): Promise<void> => {
  const io = getIO();

  for (const nsp of [io.of("/"), io.of("/whiteboard")]) {
    const sockets = await nsp.in(projectId).fetchSockets();

    for (const socket of sockets) {
      if (socket.data.user?.id === memberId) {
        socket.emit("removed_from_project", { projectId });
        socket.disconnect(true);
      }
    }
  }
};
