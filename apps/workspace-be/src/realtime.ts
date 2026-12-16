import type http from "node:http";
import { Server } from "socket.io";
import { allowedOrigins } from "./app.js";
import { socketAuth } from "./middleware/socket-auth.middleware.js";
import { registerChatHandlers } from "./Services/chat.service.js";
import {
  instantiateMeetingState,
  registerMeetingHandlers,
  registerWhiteboardHandlers,
} from "./Services/project.service.js";
import { setIO } from "./utils/socket.js";

export const createRealtimeServer = (server: http.Server) => {
  const io = new Server(server, {
    cors: { origin: allowedOrigins, methods: ["GET", "POST"] },
  });

  setIO(io);
  io.use(socketAuth);
  io.of("/whiteboard").use(socketAuth);

  registerChatHandlers(io);
  registerWhiteboardHandlers(io);
  registerMeetingHandlers(io);
  instantiateMeetingState(io);

  return io;
};
