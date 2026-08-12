import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";

function Restoring() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground"
      role="status"
    >
      Restaurando a sessao...
    </div>
  );
}

/**
 * Protege as rotas que dependem de conta.
 *
 * Enquanto a sessao guardada esta sendo restaurada, nada e decidido: redirecionar
 * nesse intervalo jogaria para a tela de login todo mundo que apenas recarregou
 * a pagina.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <Restoring />;
  }

  if (status !== "authenticated") {
    // `from` permite voltar ao destino original depois do login.
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }

  return children;
}

/** Evita que quem ja entrou volte para a tela de login. */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === "loading") {
    return <Restoring />;
  }

  if (status === "authenticated") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
