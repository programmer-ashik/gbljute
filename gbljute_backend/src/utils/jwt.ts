import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "./api-error.js";
import { UserRole } from "../models/user.model.js";

export type TokenType = "access" | "refresh";

export interface JwtPayload {
  sub: string;
  role: UserRole;
  type: TokenType;
  tokenVersion: number;
}

const signOptions = (expiresIn: string): SignOptions =>
  ({ expiresIn }) as SignOptions;

export const generateToken = (
  userId: string,
  role: UserRole = "customer",
  tokenVersion = 0,
) => {
  const payload: JwtPayload = {
    sub: userId,
    role,
    type: "access",
    tokenVersion,
  };
  return jwt.sign(payload, env.JWT_SECRET, signOptions(env.JWT_EXPIRES_IN));
};

export const generateRefreshToken = (
  userId: string,
  role: UserRole = "customer",
  tokenVersion = 0,
) => {
  const payload: JwtPayload = {
    sub: userId,
    role,
    type: "refresh",
    tokenVersion,
  };
  return jwt.sign(
    payload,
    env.JWT_REFRESH_SECRET,
    signOptions(env.JWT_REFRESH_EXPIRES_IN),
  );
};

export const generateTokenPair = (
  userId: string,
  role: UserRole,
  tokenVersion = 0,
) => {
  return {
    accessToken: generateToken(userId, role, tokenVersion),
    refreshToken: generateRefreshToken(userId, role, tokenVersion),
  };
};

export const verifyToken = (token: string): JwtPayload => {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    // Strict: other tokens signed with this key (unsubscribe links, invitations, the
    // two-step sign-in challenge) must never work as a session.
    if (payload.type !== "access") {
      throw new ApiError(401, "Invalid token type", "UNAUTHORIZED");
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(401, "Invalid or expired token", "UNAUTHORIZED");
  }
};

export const verifyRefreshToken = (token: string): JwtPayload => {
  try {
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
    if (payload.type !== "refresh") {
      throw new ApiError(401, "Invalid refresh token", "UNAUTHORIZED");
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(401, "Invalid or expired refresh token", "UNAUTHORIZED");
  }
};
