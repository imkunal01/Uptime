import { randomUUID } from "node:crypto";
import path from "node:path";
import request, { type Response as SupertestResponse } from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  apiErrorSchema,
  authResponseSchema,
  meResponseSchema,
} from "@uptime/shared";
import { createApp } from "../../app.js";
import { createPrismaClient } from "../../db.js";
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from "../../middleware/csrf.js";
import { REFRESH_COOKIE_NAME, hashRefreshToken } from "./token.js";

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(path.resolve(process.cwd(), "../../.env"));
  } catch {
    // Allow CI/environment to provide DATABASE_URL directly without a .env file.
  }
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run auth integration tests");
}

const APP_ORIGIN = "http://localhost:5173";
const TEST_SECRET = "test-jwt-access-secret-at-least-32-chars-long";
const TEST_PREFIX = `auth-test-${randomUUID()}-`;

const prisma = createPrismaClient(databaseUrl);
const app = createApp(
  {
    checkDatabase: async () => {},
    checkRedis: async () => {},
  },
  {
    prisma,
    config: {
      jwtAccessSecret: TEST_SECRET,
      accessTokenTtlMin: 15,
      refreshTokenTtlDays: 7,
    },
    nodeEnv: "test",
    appOrigin: APP_ORIGIN,
  },
);

function makeEmail(label: string): string {
  return `${TEST_PREFIX}${label}@test.local`;
}

function getSetCookieHeaders(res: SupertestResponse): string[] {
  const header = res.headers["set-cookie"];
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

function extractRefreshCookie(res: SupertestResponse): {
  header: string;
  cookiePair: string;
  rawValue: string;
} {
  const cookies = getSetCookieHeaders(res);
  const match = cookies.find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`));
  expect(match).toBeDefined();
  const cookiePair = match!.split(";")[0]!;
  const rawValue = cookiePair.slice(`${REFRESH_COOKIE_NAME}=`.length);
  return { header: match!, cookiePair, rawValue };
}

beforeAll(async () => {
  await prisma.$connect();
});

afterAll(async () => {
  await prisma.user.deleteMany({
    where: {
      email: { startsWith: TEST_PREFIX },
    },
  });
  await prisma.$disconnect();
});

describe("Phase 1 Authentication API", () => {
  it("registers a user, hashes password and refresh token, and sets httpOnly cookie", async () => {
    const email = makeEmail("register");
    const password = "StrongPassword123!";

    const res = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", APP_ORIGIN)
      .send({ email: `  ${email.toUpperCase()}  `, password });

    expect(res.status).toBe(201);
    const parsed = authResponseSchema.safeParse(res.body);
    expect(parsed.success).toBe(true);
    expect(res.body.user.email).toBe(email);
    expect(res.body.user.passwordHash).toBeUndefined();

    const cookie = extractRefreshCookie(res);
    expect(cookie.header).toContain("HttpOnly");
    expect(cookie.header).toContain("SameSite=Lax");
    expect(cookie.header).toContain("Path=/api/v1/auth");

    const dbUser = await prisma.user.findUnique({ where: { email } });
    expect(dbUser).not.toBeNull();
    expect(dbUser!.passwordHash).not.toBe(password);
    expect(dbUser!.passwordHash).toContain("$argon2");

    const dbToken = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(cookie.rawValue) },
    });
    expect(dbToken).not.toBeNull();
    expect(dbToken!.tokenHash).not.toBe(cookie.rawValue);
    expect(dbToken!.revokedAt).toBeNull();
  });

  it("rejects duplicate registration with 409 and invalid input with 400", async () => {
    const email = makeEmail("dup");
    const first = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "StrongPassword123!" });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "AnotherPassword123!" });
    expect(duplicate.status).toBe(409);
    expect(apiErrorSchema.safeParse(duplicate.body).success).toBe(true);

    const invalid = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "not-an-email", password: "short" });
    expect(invalid.status).toBe(400);
    expect(apiErrorSchema.safeParse(invalid.body).success).toBe(true);
  });

  it("rejects wrong password and unknown email with identical 401 message", async () => {
    const email = makeEmail("login");
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "CorrectPassword1!" });
    expect(reg.status).toBe(201);

    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: "WrongPassword1!" });
    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: makeEmail("missing"), password: "WrongPassword1!" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);

    const okLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: "CorrectPassword1!" });
    expect(okLogin.status).toBe(200);
    expect(authResponseSchema.safeParse(okLogin.body).success).toBe(true);
  });

  it("protects GET /api/v1/me when logged out or token is invalid", async () => {
    const missing = await request(app).get("/api/v1/me");
    expect(missing.status).toBe(401);

    const badToken = await request(app)
      .get("/api/v1/me")
      .set("Authorization", "Bearer not-a-valid-jwt");
    expect(badToken.status).toBe(401);

    const email = makeEmail("me");
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "StrongPassword123!" });
    expect(reg.status).toBe(201);

    const me = await request(app)
      .get("/api/v1/me")
      .set("Authorization", `Bearer ${reg.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(meResponseSchema.safeParse(me.body).success).toBe(true);
    expect(me.body.user.email).toBe(email);
    expect(me.body.user.passwordHash).toBeUndefined();
  });

  it("rotates refresh tokens and revokes active tokens on replay", async () => {
    const email = makeEmail("refresh");
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "StrongPassword123!" });
    expect(reg.status).toBe(201);
    const firstCookie = extractRefreshCookie(reg);

    const rotated = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", APP_ORIGIN)
      .set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE)
      .set("Cookie", firstCookie.cookiePair);

    expect(rotated.status).toBe(200);
    expect(authResponseSchema.safeParse(rotated.body).success).toBe(true);
    const secondCookie = extractRefreshCookie(rotated);
    expect(secondCookie.rawValue).not.toBe(firstCookie.rawValue);

    const oldRow = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(firstCookie.rawValue) },
    });
    expect(oldRow?.revokedAt).not.toBeNull();

    // Replay the already-revoked first token -> 401 and revoke the second token too.
    const replay = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", APP_ORIGIN)
      .set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE)
      .set("Cookie", firstCookie.cookiePair);
    expect(replay.status).toBe(401);

    const secondRowAfterReplay = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(secondCookie.rawValue) },
    });
    expect(secondRowAfterReplay?.revokedAt).not.toBeNull();
  });

  it("revokes refresh token on logout and clears cookie", async () => {
    const email = makeEmail("logout");
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "StrongPassword123!" });
    expect(reg.status).toBe(201);
    const cookie = extractRefreshCookie(reg);

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set("Origin", APP_ORIGIN)
      .set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE)
      .set("Cookie", cookie.cookiePair);

    expect(logout.status).toBe(204);
    const clearedCookies = getSetCookieHeaders(logout);
    expect(clearedCookies.some((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=;`))).toBe(
      true,
    );

    const row = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(cookie.rawValue) },
    });
    expect(row?.revokedAt).not.toBeNull();

    const refreshAfterLogout = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", APP_ORIGIN)
      .set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE)
      .set("Cookie", cookie.cookiePair);
    expect(refreshAfterLogout.status).toBe(401);
  });

  it("blocks CSRF on missing header or mismatched Origin", async () => {
    const missingHeader = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", APP_ORIGIN);
    expect(missingHeader.status).toBe(403);

    const badOrigin = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", "https://evil.example")
      .send({ email: makeEmail("csrf"), password: "StrongPassword123!" });
    expect(badOrigin.status).toBe(403);
  });
});
