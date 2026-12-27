import { useCallback, useEffect, useState } from "react";
import { healthResponseSchema, type HealthResponse } from "@uptime/shared";

type CheckState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error"; message: string; data?: HealthResponse };

export function App() {
  const [state, setState] = useState<CheckState>({ kind: "loading" });

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    setState({ kind: "loading" });

    try {
      const response = await fetch("/health", { signal });
      const rawBody: unknown = await response.json().catch(() => null);
      const parsed = healthResponseSchema.safeParse(rawBody);

      if (response.ok && parsed.success && parsed.data.status === "ok") {
        setState({ kind: "ok", data: parsed.data });
        return;
      }

      if (parsed.success) {
        setState({
          kind: "error",
          message:
            parsed.data.error?.message ??
            `Health check failed with status ${response.status}`,
          data: parsed.data,
        });
        return;
      }

      setState({
        kind: "error",
        message: response.ok
          ? "API returned an unexpected /health response shape"
          : `API returned HTTP ${response.status}`,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setState({
        kind: "error",
        message:
          error instanceof Error
            ? `Could not reach API: ${error.message}`
            : "Could not reach API",
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  return (
    <main className="card">
      <p className="eyebrow">Phase 0 Setup</p>
      <h1>Uptime Monitor Status</h1>

      {state.kind === "loading" && (
        <div className="status-banner status-loading" role="status">
          Checking API...
        </div>
      )}

      {state.kind === "ok" && (
        <div className="status-banner status-ok" role="status">
          API OK
        </div>
      )}

      {state.kind === "error" && (
        <div className="status-banner status-error" role="alert">
          API Error
        </div>
      )}

      {(state.kind === "ok" || state.kind === "error") && state.data && (
        <ul className="services">
          <li>
            <span>PostgreSQL</span>
            <span
              className={
                state.data.services.database === "ok"
                  ? "badge-ok"
                  : "badge-error"
              }
            >
              {state.data.services.database}
            </span>
          </li>
          <li>
            <span>Redis</span>
            <span
              className={
                state.data.services.redis === "ok" ? "badge-ok" : "badge-error"
              }
            >
              {state.data.services.redis}
            </span>
          </li>
        </ul>
      )}

      {state.kind === "error" && <p className="detail">{state.message}</p>}

      <button
        type="button"
        disabled={state.kind === "loading"}
        onClick={() => {
          void checkHealth();
        }}
      >
        Retry
      </button>
    </main>
  );
}
