import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { LuChevronRight, LuRefreshCw } from "react-icons/lu";
import { LogoMark } from "@/components/LogoMark";

export interface PageShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  children: ReactNode;
}

export function PageShell({
  title,
  description,
  actions,
  breadcrumbs,
  children,
}: PageShellProps) {
  const location = useLocation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [location.pathname]);

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:gap-7 lg:px-10"
    >
      <header className="flex flex-col gap-5">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="Caminho da página">
            <ol className="flex flex-wrap items-center gap-1.5 eyebrow text-ink-400">
              {breadcrumbs.map((entry, index) => (
                <li key={`${entry.label}-${index}`} className="flex items-center gap-1.5">
                  {index > 0 ? (
                    <LuChevronRight size={11} className="text-ink-600" />
                  ) : null}
                  {entry.to ? (
                    <Link
                      to={entry.to}
                      className="transition-colors hover:text-tally-400"
                    >
                      {entry.label}
                    </Link>
                  ) : (
                    <span className="text-ink-200">{entry.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="font-cond text-2xl leading-none font-bold tracking-[0.01em] text-paper uppercase outline-none sm:text-3xl"
            >
              {title}
            </h1>
            {description ? (
              <p className="max-w-[62ch] text-sm text-ink-300">{description}</p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </div>

        <hr className="hairline" />
      </header>

      {children}
    </main>
  );
}

export function CenteredCard({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <main
      id="main-content"
      className="grain relative min-h-dvh overflow-y-auto bg-ink-950"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.028) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.028) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage:
            "radial-gradient(120% 90% at 20% 0%, #000 20%, transparent 78%)",
        }}
      />
      <a className="skip-link" href="#auth-card">
        Pular para o formulário
      </a>
      <div id="auth-card" className="relative">
        {wide ? (
          children
        ) : (
          <div className="rise-in mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-center gap-6 px-6 py-12">
            <Link to="/" className="flex items-center gap-2.5 self-start">
              <LogoMark size={19} className="text-paper" />
              <span className="font-cond text-base leading-none font-bold tracking-[0.24em] text-paper uppercase">
                Mester
              </span>
            </Link>
            {children}
          </div>
        )}
      </div>
    </main>
  );
}

export function LoadingState({ variant = "grid" }: { variant?: "grid" | "list" }) {
  const count = variant === "grid" ? 6 : 4;
  return (
    <div
      role="status"
      aria-label="Carregando conteúdo"
      className={
        variant === "grid"
          ? "grid grid-cols-[repeat(auto-fill,minmax(248px,1fr))] gap-4"
          : "flex flex-col gap-2"
      }
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-lg border border-line-soft bg-ink-850 p-4"
        >
          {variant === "grid" ? <Skeleton className="h-24 w-full rounded-md" /> : null}
          <Skeleton className="h-3.5 w-2/3 rounded-sm" />
          <Skeleton className="h-2.5 w-1/3 rounded-sm" />
        </div>
      ))}
      <span className="visually-hidden">Carregando…</span>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <section
      role="alert"
      className="tally-bar flex flex-wrap items-center gap-5 rounded-lg border border-alarm-500/35 bg-alarm-soft/40 py-5 pr-5 pl-6 before:bg-alarm-500"
    >
      <div className="flex min-w-[240px] flex-1 flex-col gap-1">
        <p className="eyebrow text-alarm-400">Falhou</p>
        <p className="text-md font-semibold text-paper">Não foi possível carregar</p>
        <p className="text-sm text-ink-300">{message}</p>
      </div>
      {onRetry ? (
        <Button type="button" variant="outline" onClick={onRetry}>
          <LuRefreshCw size={15} />
          Tentar novamente
        </Button>
      ) : null}
    </section>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-line-strong bg-ink-900/60 px-6 py-14 text-center">
      <span
        aria-hidden="true"
        className="grid size-11 place-items-center rounded-md border border-line-strong text-lg text-ink-400"
      >
        {icon ?? "+"}
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="font-cond text-xl font-bold tracking-[0.02em] text-paper uppercase">
          {title}
        </h2>
        <p className="mx-auto max-w-[46ch] text-sm text-ink-300">{description}</p>
      </div>
      {action}
    </section>
  );
}

export function StateMessage({
  loading,
  error,
  empty,
  emptyMessage,
  onRetry,
  emptyAction,
}: {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyMessage?: string;
  onRetry?: () => void;
  emptyAction?: ReactNode;
}) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty) {
    return (
      <EmptyState
        title="Nada por aqui ainda"
        description={emptyMessage ?? "Crie o primeiro item para começar."}
        action={emptyAction}
      />
    );
  }
  return null;
}
