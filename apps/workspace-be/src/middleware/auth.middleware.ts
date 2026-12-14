import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { z } from "zod";
import userModel, { type UserDocument } from "../Models/user.model.js";

const keycloakClaimsSchema = z.object({
  sub: z.string(),
  email: z.string(),
  preferred_username: z.string(),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
  azp: z.string(),
  typ: z.literal("Bearer"),
});

export type KeycloakClaims = z.infer<typeof keycloakClaimsSchema>;

declare global {
  namespace Express {
    interface Request {
      auth?: KeycloakClaims;
      currentUser?: UserDocument;
    }
  }
}

type Verifier = {
  issuer: string;
  jwks: ReturnType<typeof createRemoteJWKSet>;
};

let verifier: Verifier | undefined;

const getVerifier = (): Verifier => {
  if (!verifier) {
    const issuer = `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`;
    verifier = {
      issuer,
      jwks: createRemoteJWKSet(
        new URL(`${issuer}/protocol/openid-connect/certs`),
      ),
    };
  }
  return verifier;
};

export const verifyToken = async (
  token: string,
): Promise<KeycloakClaims | null> => {
  const { issuer, jwks } = getVerifier();

  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      algorithms: ["RS256"],
      clockTolerance: 5,
    });

    const claims = keycloakClaimsSchema.safeParse(payload);
    if (!claims.success || claims.data.azp !== process.env.KEYCLOAK_CLIENT_ID) {
      return null;
    }

    return claims.data;
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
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
