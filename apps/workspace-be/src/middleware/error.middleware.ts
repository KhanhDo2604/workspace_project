import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../utils/http-error.js";

export const notFoundHandler = (_req: Request, res: Response): void => {
  res.status(404).json({ message: "Route not found" });
};

export const errorHandler = (
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message });
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ message: "Malformed JSON body" });
    return;
  }

  req.log.error({ err: error }, "Unhandled error");
  res.status(500).json({ message: "Internal server error" });
};
