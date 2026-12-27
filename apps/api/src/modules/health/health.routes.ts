import { Router } from "express";
import { createHealthController } from "./health.controller.js";
import type { HealthDependencies } from "./health.service.js";

export function createHealthRouter(deps: HealthDependencies): Router {
  const router = Router();
  router.get("/health", createHealthController(deps));
  return router;
}
