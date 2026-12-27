import type { PrismaClient } from "@prisma/client";
import type { Request, Response } from "express";
import type { LoginInput, RegisterInput } from "@uptime/shared";
import { AppError } from "../../errors.js";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
  type AuthConfig,
} from "./auth.service.js";
import {
  REFRESH_COOKIE_NAME,
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
} from "./token.js";

export interface AuthControllerDeps {
  prisma: PrismaClient;
  config: AuthConfig;
  nodeEnv: string;
}

function readRefreshCookie(req: Request): string | undefined {
  const value: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function createAuthController(deps: AuthControllerDeps) {
  const setCookie = (res: Response, token: string): void => {
    res.cookie(
      REFRESH_COOKIE_NAME,
      token,
      getRefreshCookieOptions(deps.nodeEnv, deps.config.refreshTokenTtlDays),
    );
  };

  const clearCookie = (res: Response): void => {
    res.clearCookie(
      REFRESH_COOKIE_NAME,
      getClearRefreshCookieOptions(deps.nodeEnv),
    );
  };

  return {
    async register(req: Request, res: Response): Promise<void> {
      const input = req.body as RegisterInput;
      const session = await registerUser(deps.prisma, deps.config, input);
      setCookie(res, session.refreshToken);
      res.status(201).json({
        user: session.user,
        accessToken: session.accessToken,
      });
    },

    async login(req: Request, res: Response): Promise<void> {
      const input = req.body as LoginInput;
      const session = await loginUser(deps.prisma, deps.config, input);
      setCookie(res, session.refreshToken);
      res.status(200).json({
        user: session.user,
        accessToken: session.accessToken,
      });
    },

    async refresh(req: Request, res: Response): Promise<void> {
      const rawToken = readRefreshCookie(req);
      try {
        const session = await refreshSession(deps.prisma, deps.config, rawToken);
        setCookie(res, session.refreshToken);
        res.status(200).json({
          user: session.user,
          accessToken: session.accessToken,
        });
      } catch (err) {
        clearCookie(res);
        throw err;
      }
    },

    async logout(req: Request, res: Response): Promise<void> {
      const rawToken = readRefreshCookie(req);
      await logoutUser(deps.prisma, rawToken);
      clearCookie(res);
      res.status(204).send();
    },

    async me(req: Request, res: Response): Promise<void> {
      if (!req.userId) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication required");
      }
      const user = await getCurrentUser(deps.prisma, req.userId);
      res.status(200).json({ user });
    },
  };
}
