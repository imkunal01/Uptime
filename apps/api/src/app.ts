import cookieParser from "cookie-parser";
import express, { type Express } from "express";
import { errorHandler } from "./middleware/error.js";
import {
  createAuthRouter,
  type AuthRouterDeps,
} from "./modules/auth/auth.routes.js";
import { createHealthRouter } from "./modules/health/health.routes.js";
import type { HealthDependencies } from "./modules/health/health.service.js";

export function createApp(
  healthDeps: HealthDependencies,
  authDeps?: AuthRouterDeps,
): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json());
  app.use(cookieParser());

  app.use(createHealthRouter(healthDeps));

  if (authDeps) {
    app.use("/api/v1", createAuthRouter(authDeps));
  }

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  });

  app.use(errorHandler);

  return app;
}
