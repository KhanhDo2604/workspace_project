import type { NextFunction, Request, Response } from "express";
import type { UserDocument } from "../Models/user.model.js";
import userModel from "../Models/user.model.js";

export interface KeycloakClaims {
  sub: string;
  email: string;
  preferred_username: string;
  given_name?: string;
  family_name?: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: KeycloakClaims;
      currentUser?: UserDocument;
    }
  }
}

const userInfoUrl = () =>
  `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/userinfo`;

export const verifyToken = async (
  token: string,
): Promise<KeycloakClaims | null> => {
  const response = await fetch(userInfoUrl(), {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    return null;
  }
  return (await response.json()) as KeycloakClaims;
};

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ message: "No token provided" });
    return;
  }

  try {
    const claims = await verifyToken(header.slice("Bearer ".length));

    if (!claims) {
      res.status(401).json({ message: "Invalid token" });
      return;
    }

    req.auth = claims;
    next();
  } catch (error) {
    console.error("Auth error:", error);
    res.status(401).json({ message: "Unauthorized" });
  }
};

export const loadCurrentUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.auth) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const user = await userModel.findOne({ keycloakId: req.auth.sub });

  if (!user) {
    res.status(403).json({ message: "User has not been synced" });
    return;
  }

  req.currentUser = user;
  next();
};

export const getCurrentUser = (req: Request): UserDocument => {
  if (!req.currentUser) {
    throw new Error("requireUser middleware is not applied to this route");
  }
  return req.currentUser;
};

export const requireUser = [authenticate, loadCurrentUser];
