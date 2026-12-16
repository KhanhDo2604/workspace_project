import http from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import type { Server } from "socket.io";
import { io as connect, type Socket as ClientSocket } from "socket.io-client";
import { createApp } from "../../src/app.js";
import { createRealtimeServer } from "../../src/realtime.js";
import {
  clearDatabase,
  createUser,
  startDatabase,
  stopDatabase,
} from "../helpers/setup.js";

const app = createApp();
const clients: ClientSocket[] = [];
let io: Server;
let url: string;

const openSocket = (token?: string) => {
  const socket = connect(url, {
    transports: ["websocket"],
    reconnection: false,
    auth: token ? { token } : {},
  });
  clients.push(socket);
  return socket;
};

const nextEvent = (socket: ClientSocket, event: string, timeoutMs = 1000) =>
  new Promise<unknown>((resolve) => {
    const timer = setTimeout(() => resolve("timeout"), timeoutMs);
    socket.once(event, (data: unknown) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

const createProject = async (auth: Record<string, string>) => {
  const res = await request(app)
    .post("/api/project/create")
    .set(auth)
    .send({ title: "Realtime", description: "Socket test" });
  return res.body.project._id as string;
};

beforeAll(async () => {
  await startDatabase();
  const server = http.createServer(app);
  io = createRealtimeServer(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  clients.splice(0).forEach((socket) => socket.disconnect());
  await clearDatabase();
});

afterAll(async () => {
  await io.close();
  await stopDatabase();
});

it("rejects connections without a token", async () => {
  const error = await nextEvent(openSocket(), "connect_error");
  expect(error).toMatchObject({ message: "Unauthorized" });
});

it("only lets members join a project room", async () => {
  const owner = await createUser("owner");
  const outsider = await createUser("outsider");
  const projectId = await createProject(owner.auth);

  const ownerSocket = openSocket(owner.token);
  const outsiderSocket = openSocket(outsider.token);

  const ownerState = nextEvent(ownerSocket, "meeting_state_update");
  const outsiderState = nextEvent(outsiderSocket, "meeting_state_update", 500);
  ownerSocket.emit("join_project", projectId);
  outsiderSocket.emit("join_project", projectId);

  expect(await ownerState).toBe(false);
  expect(await outsiderState).toBe("timeout");
});

it("disconnects a member removed from the project", async () => {
  const owner = await createUser("owner");
  const member = await createUser("member");
  const projectId = await createProject(owner.auth);

  await request(app)
    .put("/api/project/add-member")
    .set(owner.auth)
    .send({ projectId, email: member.user.email });

  const memberSocket = openSocket(member.token);
  const joined = nextEvent(memberSocket, "meeting_state_update");
  memberSocket.emit("join_project", projectId);
  await joined;

  const removed = nextEvent(memberSocket, "removed_from_project");
  await request(app)
    .put("/api/project/remove-member")
    .set(owner.auth)
    .send({ projectId, memberId: member.user._id.toString() })
    .expect(200);

  expect(await removed).toEqual({ projectId });
});
