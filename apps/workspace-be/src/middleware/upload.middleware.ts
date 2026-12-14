import type { NextFunction, Request, Response } from "express";
import multer from "multer";

export const ALLOWED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

class InvalidFileTypeError extends Error {}

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_AVATAR_TYPES.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(
        new InvalidFileTypeError("Only JPEG, PNG and WebP images are allowed"),
      );
    }
  },
}).single("file");

export const uploadAvatar = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  avatarUpload(req, res, (error: unknown) => {
    if (
      error instanceof multer.MulterError &&
      error.code === "LIMIT_FILE_SIZE"
    ) {
      res.status(400).json({ message: "File size exceeds 5MB limit" });
      return;
    }

    if (
      error instanceof multer.MulterError ||
      error instanceof InvalidFileTypeError
    ) {
      res.status(400).json({ message: error.message });
      return;
    }

    if (error) {
      next(error);
      return;
    }

    next();
  });
};
