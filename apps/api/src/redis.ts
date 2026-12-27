import { Redis } from "ioredis";

export function createRedisClient(redisUrl: string): Redis {
  const client = new Redis(redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 2000,
    commandTimeout: 2000,
  });

  // Prevent unhandled error events from crashing the process while Redis is down;
  // /health reports Redis status directly when PING fails.
  client.on("error", () => {});

  return client;
}

export async function checkRedisHealth(redis: Redis): Promise<void> {
  if (redis.status === "wait" || redis.status === "close") {
    await redis.connect();
  }

  const reply = await redis.ping();
  if (reply !== "PONG") {
    throw new Error(`Unexpected Redis PING response: ${reply}`);
  }
}
