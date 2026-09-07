import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RefreshIcon } from "../../components/Icons";
import { ApiError } from "../../api/client";
import { requestSync, subscribeSyncStatus, type SyncStatus } from "../../sync/syncEngine";

const DOT_CLASS: Record<SyncStatus, string> = {
  synced: "bg-ink-500",
  dirty: "bg-veil-400",
  syncing: "bg-veil-400 tally-pulse",
  error: "bg-alarm-500",
  conflict: "bg-alarm-400",
};

const LABELS: Record<SyncStatus, string> = {
  synced: "Sincronizado",
  dirty: "Alterações locais",
  syncing: "Sincronizando…",
  error: "Falha ao sincronizar",
  conflict: "Atualizado por outra sessão",
};

export function SyncIndicator({ tabletopId }: { tabletopId: string }) {
  const [status, setStatus] = useState<SyncStatus>("synced");

  useEffect(
    () => subscribeSyncStatus(tabletopId, setStatus),
    [tabletopId],
  );

  const handleSyncNow = async () => {
    try {
      await requestSync(tabletopId);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível sincronizar agora.",
      );
    }
  };

  return (
    <div
      title={LABELS[status]}
      role="status"
      aria-live="polite"
      className="flex h-7 items-center gap-2 rounded-md border border-line-soft bg-ink-850 pr-1 pl-2.5"
    >
      <span
        aria-hidden="true"
        className={`size-1.5 shrink-0 rounded-full ${DOT_CLASS[status]}`}
      />
      <span className="eyebrow text-ink-400">{LABELS[status]}</span>
      {status === "dirty" || status === "error" ? (
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label="Sincronizar agora"
          title="Sincronizar agora"
          onClick={() => void handleSyncNow()}
        >
          <RefreshIcon size={13} />
        </Button>
      ) : null}
    </div>
  );
}
