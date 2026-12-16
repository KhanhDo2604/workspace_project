import request from "supertest";
import { createApp } from "../../src/app.js";
import {
  clearDatabase,
  createUser,
  startDatabase,
  stopDatabase,
} from "../helpers/setup.js";

const app = createApp();

beforeAll(startDatabase);
afterEach(clearDatabase);
afterAll(stopDatabase);

const createProject = async (auth: Record<string, string>, title = "Alpha") => {
  const res = await request(app)
    .post("/api/project/create")
    .set(auth)
    .send({ title, description: "Test project" })
    .expect(201);
  return res.body.project._id as string;
};

describe("authentication", () => {
  it("rejects requests without a token", async () => {
    await request(app).get("/api/project/user").expect(401);
  });

  it("rejects tokens that fail verification", async () => {
    await request(app)
      .get("/api/project/user")
      .set({ Authorization: "Bearer forged" })
      .expect(401);
  });
});

describe("project access", () => {
  it("hides a project from non-members", async () => {
    const owner = await createUser("owner");
    const outsider = await createUser("outsider");
    const projectId = await createProject(owner.auth);

    await request(app)
      .get(`/api/project/get-task/${projectId}`)
      .set(outsider.auth)
      .expect(404);
  });

  it("lets members read but not manage the project", async () => {
    const owner = await createUser("owner");
    const member = await createUser("member");
    const projectId = await createProject(owner.auth);

    await request(app)
      .put("/api/project/add-member")
      .set(owner.auth)
      .send({ projectId, email: member.user.email })
      .expect(200);

    await request(app)
      .get(`/api/project/get-task/${projectId}`)
      .set(member.auth)
      .expect(200);
    await request(app)
      .delete(`/api/project/delete/${projectId}`)
      .set(member.auth)
      .expect(403);
  });

  it("prevents the host from removing themselves", async () => {
    const owner = await createUser("owner");
    const projectId = await createProject(owner.auth);

    await request(app)
      .put("/api/project/remove-member")
      .set(owner.auth)
      .send({ projectId, memberId: owner.user._id.toString() })
      .expect(400);
  });
});

describe("validation", () => {
  it("rejects a task due before it starts", async () => {
    const owner = await createUser("owner");
    const projectId = await createProject(owner.auth);

    const res = await request(app)
      .post(`/api/project/create-task/${projectId}`)
      .set(owner.auth)
      .send({
        title: "Task",
        description: "Details",
        userIds: [owner.user._id.toString()],
        startDay: 2000,
        dueDay: 1000,
      })
      .expect(400);

    expect(res.body.errors[0].path).toBe("dueDay");
  });

  it("ignores projectId when updating a meeting", async () => {
    const owner = await createUser("owner");
    const projectA = await createProject(owner.auth, "A");
    const projectB = await createProject(owner.auth, "B");
    const startTime = Math.floor(Date.now() / 1000) + 3600;

    const created = await request(app)
      .post("/api/project/create-meeting")
      .set(owner.auth)
      .send({
        projectId: projectA,
        title: "Sync",
        startTime,
        endTime: startTime + 1800,
        participants: [owner.user._id.toString()],
      })
      .expect(201);

    await request(app)
      .put(`/api/project/update-meeting/${created.body.meeting._id}`)
      .set(owner.auth)
      .send({ title: "Moved?", projectId: projectB })
      .expect(200);

    const res = await request(app)
      .get(`/api/project/get-meetings-project/${projectA}`)
      .set(owner.auth)
      .expect(200);

    expect(res.body.meetings).toHaveLength(1);
  });
});

describe("error handling", () => {
  it("returns JSON for unknown routes", async () => {
    const user = await createUser("owner");
    const res = await request(app)
      .get("/api/project/unknown/route")
      .set(user.auth)
      .expect(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });

  it("returns 400 for malformed JSON", async () => {
    await request(app)
      .post("/api/project/create")
      .set("Content-Type", "application/json")
      .send('{"title":')
      .expect(400);
  });
});
