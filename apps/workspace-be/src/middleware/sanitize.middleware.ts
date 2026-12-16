import type { NextFunction, Request, Response } from "express";

const stripMongoOperators = (value: unknown): void => {
  if (Array.isArray(value)) {
    value.forEach(stripMongoOperators);
    return;
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (key.startsWith("$") || key.includes(".")) delete record[key];
      else stripMongoOperators(record[key]);
    }
  }
};

export const sanitizeBody = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  stripMongoOperators(req.body);
  next();
};
