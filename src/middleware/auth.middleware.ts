/// <reference path="../types/express.d.ts" />
import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header("Authorization");
  if (!header) {
    throw new AppError(401, "Unauthorized");
  }

  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
  if (!token) {
    throw new AppError(401, "Unauthorized");
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret) as JwtPayload & {
      id: number;
      role: "attendee" | "organizer";
    };
    if (!payload.id || !payload.role) {
      throw new AppError(401, "Unauthorized");
    }
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(401, "Unauthorized");
  }
}

export function requireRole(role: "attendee" | "organizer") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) throw new AppError(401, "Unauthorized");
    if (req.user.role !== role) throw new AppError(403, "Forbidden");
    next();
  };
}
