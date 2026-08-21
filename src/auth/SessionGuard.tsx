import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { safeReturnPath } from "./security";

function Restoring() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground"
      role="status"
    >
      Restaurando a sessão…
    </div>
  );
}

function useRequestedPath(): string | undefined {
  const location = useLocation();
  const requested = (location.state as { from?: unknown } | null)?.from;
  return typeof requested === "string" ? requested : undefined;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  const from = `${location.pathname}${location.search}${location.hash}`;

  if (status === "loading") {
    return <Restoring />;
  }

  if (status === "mfa_required") {
    return <Navigate to="/auth/mfa-challenge" replace state={{ from }} />;
  }

  if (status !== "authenticated") {
    return <Navigate to="/" replace state={{ from }} />;
  }

  return children;
}

export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const requestedPath = useRequestedPath();

  if (status === "loading") {
    return <Restoring />;
  }

  if (status === "authenticated") {
    return <Navigate to={safeReturnPath(requestedPath)} replace />;
  }

  if (status === "mfa_required") {
    return (
      <Navigate
        to="/auth/mfa-challenge"
        replace
        state={{ from: requestedPath }}
      />
    );
  }

  return children;
}
