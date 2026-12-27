import { useAuth } from "./auth/auth-context.js";
import { AuthForm } from "./components/AuthForm.js";
import { ProtectedPage } from "./components/ProtectedPage.js";

export function App() {
  const { status } = useAuth();

  if (status === "loading") {
    return (
      <main className="card">
        <p className="eyebrow">Uptime SaaS</p>
        <h1>Checking session...</h1>
        <div className="status-banner status-loading" role="status">
          Loading...
        </div>
      </main>
    );
  }

  if (status === "authenticated") {
    return <ProtectedPage />;
  }

  return <AuthForm />;
}
