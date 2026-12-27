import { createApp } from "./app.js";
import { checkDatabaseHealth, createPrismaClient } from "./db.js";
import { loadEnv } from "./env.js";
import { checkRedisHealth, createRedisClient } from "./redis.js";

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);
const redis = createRedisClient(env.REDIS_URL);

const app = createApp({
  checkDatabase: () => checkDatabaseHealth(prisma),
  checkRedis: () => checkRedisHealth(redis),
});

const server = app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received, shutting down API...`);
  server.close(async () => {
    await Promise.allSettled([
      prisma.$disconnect(),
      redis.status === "end" ? Promise.resolve() : redis.quit(),
    ]);
    process.exit(0);
  });
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
