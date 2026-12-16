import { pino } from "pino";

const env = process.env.NODE_ENV;
const usePrettyOutput = env !== "production" && env !== "test";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (env === "test" ? "silent" : "info"),
  redact: ["req.headers.authorization", "req.headers.cookie"],
  ...(usePrettyOutput ? { transport: { target: "pino-pretty" } } : {}),
});
