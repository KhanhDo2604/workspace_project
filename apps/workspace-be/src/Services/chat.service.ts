import type { Server, Socket } from "socket.io";
import chatModel from "../Models/chat.model.js";
import {
  getSocketUser,
  withErrorHandling,
} from "../middleware/socket-auth.middleware.js";
import { isMemberOfProject } from "../middleware/project-access.middleware.js";

interface ActiveUser {
  id: string;
  name: string;
  room: string;
}

const activeUsers = new Map<string, ActiveUser>();

/**
 * Registers all Socket.IO event listeners related to chat functionality.
 * @param io - The main Socket.IO server instance.
 */
export function registerChatHandlers(io: Server) {
  io.on("connection", (socket: Socket) => {
    /**
     * Handles when a user joins a room.
     * Removes them from their previous room (if any),
     * updates the active user list, and broadcasts the new list to all members.
     */
    socket.on(
      "enterRoom",
      withErrorHandling(async ({ room }: { room: unknown }) => {
        const user = getSocketUser(socket);
        if (!(await isMemberOfProject(user.id, room))) return;

        const roomId = room as string;
        const prevRoom = getUser(socket.id)?.room;
        if (prevRoom) socket.leave(prevRoom);

        activateUser(socket.id, user.name, roomId);

        if (prevRoom) {
          io.to(prevRoom).emit("userList", { users: getUsersInRoom(prevRoom) });
        }

        socket.join(roomId);
        io.to(roomId).emit("userList", { users: getUsersInRoom(roomId) });
      }),
    );

    /**
     * Handles user disconnection.
     * Removes the user from the active list and updates room participants.
     */
    socket.on("disconnect", () => {
      const user = getUser(socket.id);
      userLeavesApp(socket.id);

      if (user) {
        io.to(user.room).emit("userList", {
          users: getUsersInRoom(user.room),
        });
      }
    });

    /**
     * Handles new chat messages.
     * Broadcasts the message to the room and saves it to MongoDB.
     */
    socket.on(
      "message",
      withErrorHandling(async ({ text }: { text: unknown }) => {
        const user = getSocketUser(socket);
        const room = getUser(socket.id)?.room;
        if (!room || typeof text !== "string" || !text.trim()) return;

        const createdAt = Date.now();

        await chatModel.create({
          userId: user.id,
          projectId: room,
          message: text,
          avatar: user.avatar,
          name: user.name,
          createdAt,
        });

        io.to(room).emit(
          "message",
          buildMsg(user.id, room, user.avatar, user.name, text, createdAt),
        );
      }),
    );

    /**
     * Handles "user is typing" activity indication.
     * Broadcasts to all users in the same room except the sender.
     */
    socket.on("activity", () => {
      const room = getUser(socket.id)?.room;
      if (room)
        socket.broadcast.to(room).emit("activity", getSocketUser(socket).name);
    });
  });
}

/**
 * Retrieves the most recent chat messages in a given project.
 * @param projectId - The unique project identifier.
 * @returns Promise containing the 50 most recent chat documents.
 */
export function getChatInProject(projectId: string) {
  return chatModel.find({ projectId }).sort({ createdAt: -1 }).limit(50).lean();
}

// Builds a chat message object.
const buildMsg = (
  userId: string,
  projectId: string,
  avatar: string,
  name: string,
  text: string,
  createdAt: number,
) => ({ userId, projectId, avatar, name, text, createdAt });

function activateUser(id: string, name: string, room: string): ActiveUser {
  const user = { id, name, room };
  activeUsers.set(id, user);
  return user;
}

function userLeavesApp(id: string): void {
  activeUsers.delete(id);
}

function getUser(id: string): ActiveUser | undefined {
  return activeUsers.get(id);
}

function getUsersInRoom(room: string): ActiveUser[] {
  return [...activeUsers.values()].filter((user) => user.room === room);
}
