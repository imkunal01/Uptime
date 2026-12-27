import {
  apiErrorSchema,
  authResponseSchema,
  healthResponseSchema,
  meResponseSchema,
  type AuthResponse,
  type HealthResponse,
  type LoginInput,
  type RegisterInput,
  type UserDto,
} from "@uptime/shared";

const CSRF_HEADER_NAME = "X-Requested-With";
const CSRF_HEADER_VALUE = "uptime-web";

// Kept in memory only (never localStorage) to reduce XSS token theft risk.
let accessToken: string | null = null;
let inFlightRefresh: Promise<AuthResponse | null> | null = null;

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

async function parseError(res: Response): Promise<ApiClientError> {
  const body: unknown = await res.json().catch(() => null);
  const parsed = apiErrorSchema.safeParse(body);
  if (parsed.success) {
    return new ApiClientError(
      res.status,
      parsed.data.error.code,
      parsed.data.error.message,
    );
  }
  return new ApiClientError(
    res.status,
    "REQUEST_FAILED",
    `Request failed with status ${res.status}`,
  );
}

// Single-flight deduplication prevents parallel 401s or React StrictMode
// double-mounts from triggering refresh-token reuse detection.
export function refreshAuthSession(): Promise<AuthResponse | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });

      if (!res.ok) {
        setAccessToken(null);
        return null;
      }

      const body: unknown = await res.json().catch(() => null);
      const parsed = authResponseSchema.safeParse(body);
      if (!parsed.success) {
        setAccessToken(null);
        return null;
      }

      setAccessToken(parsed.data.accessToken);
      return parsed.data;
    } catch {
      setAccessToken(null);
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  retryOnUnauthorized = true,
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers,
  });

  if (res.status === 401 && retryOnUnauthorized) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      return apiFetch(path, init, false);
    }
  }

  return res;
}

export async function registerRequest(input: RegisterInput): Promise<AuthResponse> {
  const res = await fetch("/api/v1/auth/register", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    throw await parseError(res);
  }

  const body: unknown = await res.json();
  const parsed = authResponseSchema.parse(body);
  setAccessToken(parsed.accessToken);
  return parsed;
}

export async function loginRequest(input: LoginInput): Promise<AuthResponse> {
  const res = await fetch("/api/v1/auth/login", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    throw await parseError(res);
  }

  const body: unknown = await res.json();
  const parsed = authResponseSchema.parse(body);
  setAccessToken(parsed.accessToken);
  return parsed;
}

export async function logoutRequest(): Promise<void> {
  const res = await fetch("/api/v1/auth/logout", {
    method: "POST",
    credentials: "include",
    headers: {
      [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
    },
  });

  setAccessToken(null);

  if (!res.ok && res.status !== 401) {
    throw await parseError(res);
  }
}

export async function fetchMe(): Promise<UserDto> {
  const res = await apiFetch("/api/v1/me");
  if (!res.ok) {
    throw await parseError(res);
  }
  const body: unknown = await res.json();
  return meResponseSchema.parse(body).user;
}

export async function fetchHealth(
  signal?: AbortSignal,
): Promise<{ ok: boolean; data: HealthResponse | null; message: string }> {
  const res = await fetch("/health", { signal });
  const rawBody: unknown = await res.json().catch(() => null);
  const parsed = healthResponseSchema.safeParse(rawBody);

  if (res.ok && parsed.success && parsed.data.status === "ok") {
    return { ok: true, data: parsed.data, message: "API OK" };
  }

  if (parsed.success) {
    return {
      ok: false,
      data: parsed.data,
      message:
        parsed.data.error?.message ??
        `Health check failed with status ${res.status}`,
    };
  }

  return {
    ok: false,
    data: null,
    message: res.ok
      ? "API returned an unexpected /health response shape"
      : `API returned HTTP ${res.status}`,
  };
}
