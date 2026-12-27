import type { PrismaClient } from "@prisma/client";
import { Router } from "express";
import { loginSchema, registerSchema } from "@uptime/shared";
import { createRequireAuth } from "../../middleware/auth.js";
import {
  createOriginCheck,
  requireCsrfHeader,
} from "../../middleware/csrf.js";
import { validateBody } from "../../middleware/validate.js";
import { createAuthController } from "./auth.controller.js";
import type { AuthConfig } from "./auth.service.js";

export interface AuthRouterDeps {
  prisma: PrismaClient;
  config: AuthConfig;
  nodeEnv: string;
  appOrigin: string;
}

export function createAuthRouter(deps: AuthRouterDeps): Router {
  const router = Router();
  const controller = createAuthController({
    prisma: deps.prisma,
    config: deps.config,
    nodeEnv: deps.nodeEnv,
  });
  const originCheck = createOriginCheck(deps.appOrigin);
  const requireAuth = createRequireAuth(deps.config.jwtAccessSecret);

  router.post(
    "/auth/register",
    originCheck,
    validateBody(registerSchema),
    controller.register,
  );
  router.post(
    "/auth/login",
    originCheck,
    validateBody(loginSchema),
    controller.login,
  );
  router.post(
    "/auth/refresh",
    originCheck,
    requireCsrfHeader,
    controller.refresh,
  );
  router.post(
    "/auth/logout",
    originCheck,
    requireCsrfHeader,
    controller.logout,
  );
  router.get("/me", requireAuth, controller.me);

  return router;
}
