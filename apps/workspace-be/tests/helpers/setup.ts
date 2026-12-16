import mongoose from "mongoose";
import schedule from "node-schedule";
import { MongoMemoryServer } from "mongodb-memory-server";
import { errors, jwtVerify } from "jose";
import userModel from "../../src/Models/user.model.js";

let mongo: MongoMemoryServer;
const claimsByToken = new Map<string, Record<string, unknown>>();

export const startDatabase = async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  (jwtVerify as jest.Mock).mockImplementation(async (token: string) => {
    const payload = claimsByToken.get(token);
    if (!payload) throw new errors.JOSEError("Invalid token");
    return { payload };
  });
};

export const clearDatabase = async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({}),
    ),
  );
  claimsByToken.clear();
};

export const stopDatabase = async () => {
  await schedule.gracefulShutdown();
  await mongoose.disconnect();
  await mongo.stop();
};

export const createUser = async (name: string) => {
  const user = await userModel.create({
    keycloakId: `kc-${name}`,
    email: `${name}@test.dev`,
    name,
  });

  const token = `token-${name}`;
  claimsByToken.set(token, {
    sub: user.keycloakId,
    email: user.email,
    preferred_username: name,
    azp: process.env.KEYCLOAK_CLIENT_ID,
    typ: "Bearer",
  });

  return { user, token, auth: { Authorization: `Bearer ${token}` } };
};
