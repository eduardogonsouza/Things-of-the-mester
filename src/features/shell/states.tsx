import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshIcon } from "../../components/Icons";

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Carregando"
      className="flex flex-col overflow-hidden rounded-lg border border-line-soft"
    >
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-4 border-b border-line-soft bg-ink-900 px-4 py-3.5 last:border-b-0"
        >
          <Skeleton className="size-4 rounded-sm" />
          <Skeleton
            className="h-3.5 rounded-sm"
            style={{ width: `${44 + ((index * 13) % 30)}%` }}
          />
          <Skeleton className="ml-auto h-2.5 w-14 rounded-sm" />
        </div>
      ))}
      <span className="visually-hidden">Carregando…</span>
    </div>
  );
}

export function GridSkeleton({ tiles = 8 }: { tiles?: number }) {
  return (
    <ul
      role="status"
      aria-label="Carregando"
      className="grid list-none grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3 p-0"
    >
      {Array.from({ length: tiles }, (_, index) => (
        <li
          key={index}
          className="flex flex-col gap-3 rounded-lg border border-line-soft bg-ink-900 p-3"
        >
          <Skeleton className="aspect-square w-full rounded-md" />
          <Skeleton className="h-3 w-4/5 rounded-sm" />
          <Skeleton className="h-2 w-2/5 rounded-sm" />
        </li>
      ))}
      <span className="visually-hidden">Carregando…</span>
    </ul>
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
      className="tally-bar flex flex-col items-start gap-3 rounded-lg border border-alarm-500/35 bg-alarm-soft/40 py-5 pr-5 pl-6 before:bg-alarm-500"
    >
      <p className="eyebrow text-alarm-400">Falhou</p>
      <div className="flex flex-col gap-1">
        <h2 className="text-md font-semibold text-paper">Não foi possível carregar</h2>
        <p className="text-sm text-ink-300">{message}</p>
      </div>
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshIcon size={14} />
          Tentar novamente
        </Button>
      ) : null}
    </section>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  actions?: ReactNode;
  hint?: string;
}

export function EmptyState({ title, description, actions, hint }: EmptyStateProps) {
  return (
    <section className="flex flex-col items-center gap-5 rounded-lg border border-dashed border-line-strong bg-ink-900/60 px-6 py-14 text-center">
      <div
        aria-hidden="true"
        className="size-14 rounded-md border border-line-strong"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      />
      <div className="flex flex-col gap-1.5">
        <h2 className="font-cond text-xl font-bold tracking-[0.02em] text-paper uppercase">
          {title}
        </h2>
        <p className="mx-auto max-w-[46ch] text-sm text-ink-300">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap justify-center gap-2">{actions}</div> : null}
      {hint ? <p className="text-xs text-ink-500">{hint}</p> : null}
    </section>
  );
}
