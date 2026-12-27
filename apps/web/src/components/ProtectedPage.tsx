import { useEffect, useState } from "react";
import type { HealthResponse, UserDto } from "@uptime/shared";
import { useAuth } from "../auth/auth-context.js";
import { ApiClientError, fetchHealth, fetchMe } from "../lib/api.js";

export function ProtectedPage() {
  const { user, logout, clearSession } = useAuth();
  const [profile, setProfile] = useState<UserDto | null>(user);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [health, setHealth] = useState<{
    loading: boolean;
    ok: boolean;
    data: HealthResponse | null;
    message: string;
  }>({ loading: true, ok: false, data: null, message: "Checking API..." });

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    void fetchMe()
      .then((freshUser) => {
        if (!cancelled) {
          setProfile(freshUser);
          setProfileError(null);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.status === 401) {
          clearSession();
          return;
        }
        setProfileError(
          err instanceof Error ? err.message : "Failed to load profile",
        );
      });

    void fetchHealth(controller.signal)
      .then((result) => {
        if (!cancelled) {
          setHealth({ loading: false, ...result });
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!cancelled) {
          setHealth({
            loading: false,
            ok: false,
            data: null,
            message:
              err instanceof Error
                ? `Could not reach API: ${err.message}`
                : "Could not reach API",
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [clearSession]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className="card">
      <p className="eyebrow">Protected Page</p>
      <h1>Signed in</h1>

      {profileError && (
        <div className="status-banner status-error" role="alert">
          {profileError}
        </div>
      )}

      {profile && (
        <dl className="profile">
          <div>
            <dt>Email</dt>
            <dd>{profile.email}</dd>
          </div>
          <div>
            <dt>User ID</dt>
            <dd className="mono">{profile.id}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{new Date(profile.createdAt).toLocaleString()}</dd>
          </div>
        </dl>
      )}

      <div
        className={
          health.loading
            ? "status-banner status-loading"
            : health.ok
              ? "status-banner status-ok"
              : "status-banner status-error"
        }
        role="status"
      >
        {health.loading ? "Checking API..." : health.ok ? "API OK" : "API Error"}
      </div>

      {health.data && (
        <ul className="services">
          <li>
            <span>PostgreSQL</span>
            <span
              className={
                health.data.services.database === "ok"
                  ? "badge-ok"
                  : "badge-error"
              }
            >
              {health.data.services.database}
            </span>
          </li>
          <li>
            <span>Redis</span>
            <span
              className={
                health.data.services.redis === "ok" ? "badge-ok" : "badge-error"
              }
            >
              {health.data.services.redis}
            </span>
          </li>
        </ul>
      )}

      {!health.loading && !health.ok && (
        <p className="detail">{health.message}</p>
      )}

      <button
        type="button"
        className="secondary-btn"
        disabled={loggingOut}
        onClick={() => void handleLogout()}
      >
        {loggingOut ? "Signing out..." : "Sign out"}
      </button>
    </main>
  );
}
