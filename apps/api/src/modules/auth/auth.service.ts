import { Prisma, type PrismaClient } from "@prisma/client";
import argon2 from "argon2";
import type { LoginInput, RegisterInput, UserDto } from "@uptime/shared";
import { AppError } from "../../errors.js";
import {
  generateRefreshToken,
  hashRefreshToken,
  signAccessToken,
} from "./token.js";

export interface AuthConfig {
  jwtAccessSecret: string;
  accessTokenTtlMin: number;
  refreshTokenTtlDays: number;
}

export interface AuthSessionResult {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUserDto(user: {
  id: string;
  email: string;
  createdAt: Date;
}): UserDto {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}

function getRefreshExpiry(ttlDays: number): Date {
  return new Date(Date.now() + ttlDays * MS_PER_DAY);
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

export async function registerUser(
  prisma: PrismaClient,
  config: AuthConfig,
  input: RegisterInput,
): Promise<AuthSessionResult> {
  const passwordHash = await argon2.hash(input.password);
  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = getRefreshExpiry(config.refreshTokenTtlDays);

  let createdUser: { id: string; email: string; createdAt: Date };
  try {
    createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
        },
        select: {
          id: true,
          email: true,
          createdAt: true,
        },
      });

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      return user;
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AppError(
        409,
        "CONFLICT",
        "An account with this email already exists",
      );
    }
    throw err;
  }

  const accessToken = await signAccessToken(
    createdUser.id,
    config.jwtAccessSecret,
    config.accessTokenTtlMin,
  );

  return {
    user: toUserDto(createdUser),
    accessToken,
    refreshToken: rawRefreshToken,
  };
}

export async function loginUser(
  prisma: PrismaClient,
  config: AuthConfig,
  input: LoginInput,
): Promise<AuthSessionResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  let passwordMatches = false;
  try {
    passwordMatches = await argon2.verify(user.passwordHash, input.password);
  } catch {
    passwordMatches = false;
  }

  if (!passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = getRefreshExpiry(config.refreshTokenTtlDays);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const accessToken = await signAccessToken(
    user.id,
    config.jwtAccessSecret,
    config.accessTokenTtlMin,
  );

  return {
    user: toUserDto(user),
    accessToken,
    refreshToken: rawRefreshToken,
  };
}

type RefreshTxResult =
  | { kind: "missing" }
  | { kind: "revoked" }
  | { kind: "expired" }
  | { kind: "ok"; user: { id: string; email: string; createdAt: Date }; rawRefreshToken: string };

export async function refreshSession(
  prisma: PrismaClient,
  config: AuthConfig,
  rawRefreshToken: string | undefined,
): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw new AppError(401, "UNAUTHORIZED", "Refresh token required");
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const now = new Date();
  const newRawRefreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(newRawRefreshToken);
  const newExpiresAt = getRefreshExpiry(config.refreshTokenTtlDays);

  // Return failure states instead of throwing inside $transaction so
  // revocations on token reuse or expiry are committed, not rolled back.
  const txResult: RefreshTxResult = await prisma.$transaction(async (tx) => {
    const existing = await tx.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            createdAt: true,
          },
        },
      },
    });

    if (!existing) {
      return { kind: "missing" };
    }

    if (existing.revokedAt !== null) {
      await tx.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return { kind: "revoked" };
    }

    if (existing.expiresAt <= now) {
      await tx.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: now },
      });
      return { kind: "expired" };
    }

    const revoked = await tx.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: now },
    });

    if (revoked.count !== 1) {
      await tx.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return { kind: "revoked" };
    }

    await tx.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: newTokenHash,
        expiresAt: newExpiresAt,
      },
    });

    return {
      kind: "ok",
      user: existing.user,
      rawRefreshToken: newRawRefreshToken,
    };
  });

  if (txResult.kind !== "ok") {
    throw new AppError(
      401,
      "INVALID_REFRESH_TOKEN",
      txResult.kind === "expired"
        ? "Refresh token expired"
        : "Invalid or revoked refresh token",
    );
  }

  const accessToken = await signAccessToken(
    txResult.user.id,
    config.jwtAccessSecret,
    config.accessTokenTtlMin,
  );

  return {
    user: toUserDto(txResult.user),
    accessToken,
    refreshToken: txResult.rawRefreshToken,
  };
}

export async function logoutUser(
  prisma: PrismaClient,
  rawRefreshToken: string | undefined,
): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(
  prisma: PrismaClient,
  userId: string,
): Promise<UserDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  return toUserDto(user);
}
