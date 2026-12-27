import request from "supertest";
import { describe, expect, it } from "vitest";
import { healthResponseSchema } from "@uptime/shared";
import { createApp } from "../../app.js";

describe("GET /health", () => {
  it("returns 200 and ok status when Postgres and Redis are reachable", async () => {
    const app = createApp({
      checkDatabase: async () => {},
      checkRedis: async () => {},
    });

    const response = await request(app).get("/health");
    const parsed = healthResponseSchema.safeParse(response.body);

    expect(response.status).toBe(200);
    expect(parsed.success).toBe(true);
    expect(response.body).toEqual({
      status: "ok",
      services: {
        database: "ok",
        redis: "ok",
      },
    });
  });

  it("returns 503 when Postgres check fails", async () => {
    const app = createApp({
      checkDatabase: async () => {
        throw new Error("Connection refused");
      },
      checkRedis: async () => {},
    });

    const response = await request(app).get("/health");
    const parsed = healthResponseSchema.safeParse(response.body);

    expect(response.status).toBe(503);
    expect(parsed.success).toBe(true);
    expect(response.body).toEqual({
      status: "error",
      services: {
        database: "error",
        redis: "ok",
      },
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Unavailable services: database",
      },
    });
  });

  it("returns 503 when Redis check fails", async () => {
    const app = createApp({
      checkDatabase: async () => {},
      checkRedis: async () => {
        throw new Error("Redis unavailable");
      },
    });

    const response = await request(app).get("/health");
    const parsed = healthResponseSchema.safeParse(response.body);

    expect(response.status).toBe(503);
    expect(parsed.success).toBe(true);
    expect(response.body).toEqual({
      status: "error",
      services: {
        database: "ok",
        redis: "error",
      },
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Unavailable services: redis",
      },
    });
  });
});
