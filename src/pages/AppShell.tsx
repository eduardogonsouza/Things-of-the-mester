import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "../auth/AuthProvider";

/**
 * Moldura das telas de conta.
 *
 * O modo convidado nao passa por aqui: ele e a propria mesa, em tela cheia.
 */
export interface AppShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  title,
  description,
  actions,
  children,
}: AppShellProps) {
  const { email, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60 bg-card/40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-4">
          <Link to="/dashboard" className="text-sm font-semibold tracking-tight">
            Mester Tabletop
          </Link>

          <nav className="flex items-center gap-1 text-sm">
            <Button variant="ghost" size="sm" render={<Link to="/dashboard" />}>
              Campanhas
            </Button>
            <Button variant="ghost" size="sm" render={<Link to="/library" />}>
              Biblioteca
            </Button>
            <Button variant="ghost" size="sm" render={<Link to="/settings" />}>
              Configuracoes
            </Button>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {email ? (
              <span className="text-xs text-muted-foreground">{email}</span>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void signOut().then(() => navigate("/"));
              }}
            >
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {description ? (
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex gap-2">{actions}</div> : null}
        </div>

        {children}
      </main>
    </div>
  );
}

export function CenteredCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

export function StateMessage({
  loading,
  error,
  empty,
  emptyMessage,
}: {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyMessage?: string;
}) {
  if (loading) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (error) {
    return (
      <p className="py-12 text-center text-sm text-destructive" role="alert">
        {error}
      </p>
    );
  }
  if (empty) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        {emptyMessage ?? "Nada por aqui ainda."}
      </p>
    );
  }
  return null;
}
