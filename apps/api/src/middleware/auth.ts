import type { RequestHandler } from "express";
import { AppError } from "../errors.js";
import { verifyAccessToken } from "../modules/auth/token.js";

export function createRequireAuth(jwtAccessSecret: string): RequestHandler {
  return async (req, _res, next) => {
    const header = req.get("authorization");
    if (!header || !header.startsWith("Bearer ")) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    const token = header.slice("Bearer ".length).trim();
    if (!token) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    try {
      const { userId } = await verifyAccessToken(token, jwtAccessSecret);
      req.userId = userId;
      next();
    } catch {
      next(new AppError(401, "UNAUTHORIZED", "Invalid or expired access token"));
    }
  };
}
