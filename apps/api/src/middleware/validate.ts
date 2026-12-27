import type { RequestHandler } from "express";
import type { z } from "zod";
import { AppError } from "../errors.js";

export function validateBody<T>(schema: z.ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const message =
        result.error.issues[0]?.message ?? "Invalid request body";
      next(new AppError(400, "VALIDATION_ERROR", message));
      return;
    }

    req.body = result.data;
    next();
  };
}
