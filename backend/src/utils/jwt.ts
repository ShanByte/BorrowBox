import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";

const ACCESS_EXPIRY = "15m";
const REFRESH_EXPIRY = "7d";

function getRequiredEnv(name: "JWT_SECRET" | "JWT_REFRESH_SECRET"): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

export interface AccessPayload {
  userId: string;
  roles: string[];
  iat?: number;
  exp?: number;
}

export interface RefreshPayload {
  userId: string;
  family: string;
  iat?: number;
  exp?: number;
}

export function generateAccessToken(userId: string, roles: string[]): string {
  const jwtSecret = getRequiredEnv("JWT_SECRET");
  return jwt.sign(
    { userId, roles } as AccessPayload,
    jwtSecret,
    { algorithm: "HS256", expiresIn: ACCESS_EXPIRY }
  );
}

export function generateRefreshToken(userId: string, family: string): string {
  const jwtRefreshSecret = getRequiredEnv("JWT_REFRESH_SECRET");
  return jwt.sign(
    { userId, family } as RefreshPayload,
    jwtRefreshSecret,
    { algorithm: "HS256", expiresIn: REFRESH_EXPIRY }
  );
}

export function generateRefreshFamily(): string {
  return randomUUID();
}

export function verifyAccessToken(token: string): AccessPayload {
  const jwtSecret = getRequiredEnv("JWT_SECRET");
  const decoded = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] }) as AccessPayload;
  return decoded;
}

export function verifyRefreshToken(token: string): RefreshPayload {
  const jwtRefreshSecret = getRequiredEnv("JWT_REFRESH_SECRET");
  const decoded = jwt.verify(token, jwtRefreshSecret, {
    algorithms: ["HS256"]
  }) as RefreshPayload;
  return decoded;
}
