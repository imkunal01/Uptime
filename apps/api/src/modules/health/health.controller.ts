import type { Request, Response } from "express";
import {
  getHealthStatus,
  type HealthDependencies,
} from "./health.service.js";

export function createHealthController(deps: HealthDependencies) {
  return async function handleGetHealth(
    _req: Request,
    res: Response,
  ): Promise<void> {
    const result = await getHealthStatus(deps);
    res.status(result.statusCode).json(result.body);
  };
}
