import type { Socket } from "socket.io";
import userModel from "../Models/user.model.js";
import { verifyToken } from "./auth.middleware.js";

export interface SocketUser {
  id: string;
  name: string;
  avatar: string;
}

const reject = (next: (err?: Error) => void) => next(new Error("Unauthorized"));

export const socketAuth = async (
  socket: Socket,
  next: (err?: Error) => void,
): Promise<void> => {
  try {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string") return reject(next);

    const claims = await verifyToken(token);
    if (!claims) return reject(next);

    const user = await userModel
      .findOne({ keycloakId: claims.sub })
      .select("name avatar")
      .lean();
    if (!user) return reject(next);

    const socketUser: SocketUser = {
      id: user._id.toString(),
      name: user.name,
      avatar: user.avatar ?? "",
    };
    socket.data.user = socketUser;
    next();
  } catch (error) {
    console.error("Socket auth error:", error);
    reject(next);
  }
};

export const getSocketUser = (socket: Socket): SocketUser => {
  const user = socket.data.user as SocketUser | undefined;
  if (!user) {
    throw new Error("socketAuth middleware is not applied to this namespace");
  }
  return user;
};

export const withErrorHandling =
  <TArgs extends unknown[]>(handler: (...args: TArgs) => Promise<void>) =>
  (...args: TArgs): void => {
    handler(...args).catch((error) =>
      console.error("Socket handler error:", error),
    );
  };
