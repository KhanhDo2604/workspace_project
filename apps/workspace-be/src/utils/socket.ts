import { Server, type Socket } from "socket.io";

let io: Server | undefined;

export const setIO = (server: Server): void => {
  io = server;
};

export const getIO = (): Server => {
  if (!io) throw new Error("Socket.IO not initialized");
  return io;
};

export const initializeSocket = (server: any) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    socket.on("joint_project", (projectId) => {
      socket.join(projectId);
    });
    socket.on("disconnect", () => {});
  });
  return io;
};
