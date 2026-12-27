import type { RequestHandler } from "express";
import { AppError } from "../errors.js";

export const CSRF_HEADER_NAME = "x-requested-with";
export const CSRF_HEADER_VALUE = "uptime-web";

export function createOriginCheck(allowedOrigin: string): RequestHandler {
  const normalizedAllowed = new URL(allowedOrigin).origin;

  return (req, _res, next) => {
    const originHeader = req.get("origin");
    if (!originHeader) {
      next();
      return;
    }

    let requestOrigin: string;
    try {
      requestOrigin = new URL(originHeader).origin;
    } catch {
      next(new AppError(403, "CSRF_ERROR", "Invalid Origin header"));
      return;
    }

    if (requestOrigin !== normalizedAllowed) {
      next(new AppError(403, "CSRF_ERROR", "Cross-origin request blocked"));
      return;
    }

    next();
  };
}

export const requireCsrfHeader: RequestHandler = (req, _res, next) => {
  if (req.get(CSRF_HEADER_NAME) !== CSRF_HEADER_VALUE) {
    next(
      new AppError(403, "CSRF_ERROR", "Missing or invalid CSRF protection header"),
    );
    return;
  }

  next();
};
