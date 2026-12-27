import { z } from "zod";

export const serviceStatusSchema = z.enum(["ok", "error"]);

export const healthResponseSchema = z.object({
  status: serviceStatusSchema,
  services: z.object({
    database: serviceStatusSchema,
    redis: serviceStatusSchema,
  }),
  error: z
    .object({
      code: z.string(),
      message: z.string(),
    })
    .optional(),
});

export type ServiceStatus = z.infer<typeof serviceStatusSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;
