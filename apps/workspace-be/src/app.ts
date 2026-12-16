import { randomUUID } from "node:crypto";
import express from "express";
import cors, { type CorsOptions } from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { pinoHttp } from "pino-http";
import { authRouter, projectRouter, userRouter } from "./Routes/index.js";
import { requireUser } from "./middleware/auth.middleware.js";
import { sanitizeBody } from "./middleware/sanitize.middleware.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";
import { logger } from "./utils/logger.js";

export const allowedOrigins: string[] = [
  process.env.CLIENT_URL || "http://localhost",
  "https://workspace-fe.happysea-04483485.australiaeast.azurecontainerapps.io",
  "http://localhost:5173",
];

const isTest = process.env.NODE_ENV === "test";

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: { message: "Too many requests, please try again later" },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: { message: "Too many login attempts, please try again later" },
});

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    callback(null, !origin || allowedOrigins.includes(origin));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  credentials: true,
};

export const createApp = () => {
  const app = express();

  app.set("trust proxy", 1);
  app.use(pinoHttp({ logger, genReqId: () => randomUUID() }));
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          connectSrc: [
            "'self'",
            process.env.KEYCLOAK_URL || "",
            process.env.CLIENT_URL || "",
            "ws:",
            "wss:",
          ],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "https:"],
          frameSrc: ["'self'", process.env.KEYCLOAK_URL || ""],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(cors(corsOptions));
  app.use(limiter);
  app.use(express.json());
  app.use(sanitizeBody);

  app.use("/api/auth", authLimiter, authRouter);
  app.use("/api/user", requireUser, userRouter);
  app.use("/api/project", requireUser, projectRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
