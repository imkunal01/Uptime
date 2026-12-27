import type { HealthResponse } from "@uptime/shared";

export interface HealthDependencies {
  checkDatabase: () => Promise<void>;
  checkRedis: () => Promise<void>;
}

export async function getHealthStatus(
  deps: HealthDependencies,
): Promise<{ statusCode: 200 | 503; body: HealthResponse }> {
  const [databaseResult, redisResult] = await Promise.allSettled([
    deps.checkDatabase(),
    deps.checkRedis(),
  ]);

  const database = databaseResult.status === "fulfilled" ? "ok" : "error";
  const redis = redisResult.status === "fulfilled" ? "ok" : "error";
  const allOk = database === "ok" && redis === "ok";

  if (allOk) {
    return {
      statusCode: 200,
      body: {
        status: "ok",
        services: { database, redis },
      },
    };
  }

  const failing: string[] = [];
  if (database === "error") failing.push("database");
  if (redis === "error") failing.push("redis");

  return {
    statusCode: 503,
    body: {
      status: "error",
      services: { database, redis },
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: `Unavailable services: ${failing.join(", ")}`,
      },
    },
  };
}
