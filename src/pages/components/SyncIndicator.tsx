import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RefreshIcon } from "../../components/Icons";
import { ApiError } from "../../api/client";
import { requestSync, subscribeSyncStatus, type SyncStatus } from "../../sync/syncEngine";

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
      className={`sync-indicator is-${status}`}
      title={LABELS[status]}
      role="status"
      aria-live="polite"
    >
      <span className="sync-indicator-dot" aria-hidden="true" />
      <span className="sync-indicator-label">{LABELS[status]}</span>
      {status === "dirty" || status === "error" ? (
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          className="sync-indicator-action"
          aria-label="Sincronizar agora"
          title="Sincronizar agora"
          onClick={() => void handleSyncNow()}
        >
          <RefreshIcon size={16} />
        </Button>
      ) : null}
    </div>
  );
}
