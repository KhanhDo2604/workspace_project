import { signout, syncUserOnFirstLogin } from "../Services/auth.service.js";
import type { Request, Response } from "express";

export const syncUser = async (req: Request, res: Response) => {
  if (!req.auth) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
  const result = await syncUserOnFirstLogin(req.auth);
  res.status(result.status).json(result);
};

/**
 * Handles user sign-out requests.
 * Extracts the JWT token from the request header and invalidates the session.
 */
export const signoutController = async (req: any, res: any) => {
  try {
    const header = req.headers.authorization;
    if (!header) return res.status(400).json({ message: "No token provided" });

    await signout(header);

    res.status(200).json({ message: "Signed out successfully" });
  } catch (err: any) {
    res.status(500).json({ message: "Error signing out", error: err.message });
  }
};
