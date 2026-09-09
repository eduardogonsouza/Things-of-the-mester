import { toast } from "sonner";
import { ApiError } from "@/api/client";
import { getSnapshot, putSnapshot } from "@/api/sync";
import {
  failRemoteSync,
  finishRemoteSync,
  listDirtyTabletopIds,
  markRemoteSyncing,
  readRemoteCache,
  readRemoteSyncState,
  writeRemoteCache,
  type RemoteSyncState,
} from "@/stores/remoteStore";
import { prepareSnapshotForSync, resolveSnapshotAssets } from "@/stores/sync/assetPipeline";
import { librarySignature, pushLibraryToAccount } from "@/stores/sync/libraryPipeline";
import {
  deferWhileInteracting,
  isBackgroundWorkSuspended,
  onBackgroundWorkReleased,
} from "@/stores/sync/interactionGate";

export type SyncStatus = "synced" | "dirty" | "syncing" | "error" | "conflict";

export function deriveSyncStatus(cache: RemoteSyncState | null): SyncStatus {
  if (!cache) return "synced";
  if (cache.syncing) return "syncing";
  if (cache.errorMessage) return "error";
  if (cache.dirty) return "dirty";
  return "synced";
}

type Listener = (status: SyncStatus) => void;
const listeners = new Map<string, Set<Listener>>();
const syncingIds = new Set<string>();
const backoffTimers = new Map<string, number>();
const backoffAttempts = new Map<string, number>();

function notify(tabletopId: string, status: SyncStatus): void {
  listeners.get(tabletopId)?.forEach((listener) => listener(status));
}

export function subscribeSyncStatus(
  tabletopId: string,
  listener: Listener,
): () => void {
  let set = listeners.get(tabletopId);
  if (!set) {
    set = new Set();
    listeners.set(tabletopId, set);
  }
  set.add(listener);

  void readRemoteSyncState(tabletopId).then((state) =>
    listener(deriveSyncStatus(state)),
  );

  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      listeners.delete(tabletopId);
    }
  };
}

const MAX_BACKOFF_MS = 60_000;
const BASE_BACKOFF_MS = 1_000;
const IDLE_SYNC_TIMEOUT_MS = 5_000;

function whenIdle(run: () => void): void {
  const scheduler = (
    globalThis as unknown as {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
    }
  ).requestIdleCallback;

  if (typeof scheduler === "function") {
    scheduler(run, { timeout: IDLE_SYNC_TIMEOUT_MS });
  } else {
    window.setTimeout(run, 0);
  }
}

function clearBackoff(tabletopId: string): void {
  const timer = backoffTimers.get(tabletopId);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    backoffTimers.delete(tabletopId);
  }
  backoffAttempts.delete(tabletopId);
}

function scheduleRetry(tabletopId: string): void {
  const attempt = (backoffAttempts.get(tabletopId) ?? 0) + 1;
  backoffAttempts.set(tabletopId, attempt);
  const delay = Math.min(BASE_BACKOFF_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS);

  const existing = backoffTimers.get(tabletopId);
  if (existing !== undefined) {
    window.clearTimeout(existing);
  }

  const timer = window.setTimeout(() => {
    backoffTimers.delete(tabletopId);
    if (deferWhileInteracting(tabletopId)) {
      return;
    }
    whenIdle(() => void syncTabletop(tabletopId));
  }, delay);
  backoffTimers.set(tabletopId, timer);
}

async function resolveConflict(tabletopId: string): Promise<void> {
  try {
    const remote = await getSnapshot(tabletopId);
    const current = await readRemoteCache(tabletopId);

    const document =
      remote.snapshot !== null && remote.snapshot !== undefined
        ? await resolveSnapshotAssets(remote.snapshot)
        : (current?.document ?? null);

    if (document) {
      await writeRemoteCache(
        {
          id: tabletopId,
          document,
          baseRevision: remote.revision,
          dirty: false,
          updatedAt: new Date().toISOString(),
          syncing: false,
          attempts: 0,
          lastAttemptAt: new Date().toISOString(),
          errorMessage: null,
          pendingChanges: null,
          localGeneration: current?.localGeneration ?? 0,
          librarySignature: current?.librarySignature ?? null,
        },
        "checkpoint",
      );
    }

    notify(tabletopId, "conflict");

    toast.warning(
      "Esta mesa foi alterada em outra sessão. A versão mais recente foi carregada nos bastidores — recarregue a página para vê-la.",
      { duration: 8000 },
    );
  } catch {
    notify(tabletopId, "error");
  }
}

export async function syncTabletop(
  tabletopId: string,
  { immediate = false }: { immediate?: boolean } = {},
): Promise<void> {
  if (syncingIds.has(tabletopId)) {
    return;
  }

  if (!immediate && isBackgroundWorkSuspended()) {
    deferWhileInteracting(tabletopId);
    return;
  }

  const cache = await readRemoteCache(tabletopId);
  if (!cache || !cache.dirty) {
    return;
  }

  syncingIds.add(tabletopId);
  const documentToSync = cache.document;

  try {
    await markRemoteSyncing(tabletopId);
    notify(tabletopId, "syncing");

    const wireSnapshot = await prepareSnapshotForSync(documentToSync);
    const result = await putSnapshot(
      tabletopId,
      cache.baseRevision,
      wireSnapshot,
    );

    const signature = librarySignature(documentToSync);
    let syncedLibrarySignature = cache.librarySignature ?? null;
    if (signature !== syncedLibrarySignature) {
      try {
        await pushLibraryToAccount(documentToSync);
        syncedLibrarySignature = signature;
      } catch {
      }
    }

    const status = await finishRemoteSync(
      tabletopId,
      cache.localGeneration,
      result.revision,
      syncedLibrarySignature,
    );
    if (status) notify(tabletopId, status);
    clearBackoff(tabletopId);
  } catch (error) {
    if (error instanceof ApiError && error.isRevisionConflict) {
      await resolveConflict(tabletopId);
      clearBackoff(tabletopId);
    } else {
      await failRemoteSync(
        tabletopId,
        error instanceof Error ? error.message : "Falha ao sincronizar.",
      );
      notify(tabletopId, "error");
      scheduleRetry(tabletopId);
    }
  } finally {
    syncingIds.delete(tabletopId);
  }
}

export function requestSync(tabletopId: string): Promise<void> {
  clearBackoff(tabletopId);
  return syncTabletop(tabletopId, { immediate: true });
}

const BACKGROUND_SYNC_INTERVAL_MS = 300_000;
let backgroundSyncActive = false;

export function startBackgroundSync(): () => void {
  if (backgroundSyncActive) {
    return () => undefined;
  }
  backgroundSyncActive = true;

  const syncAllDirty = () => {
    void listDirtyTabletopIds().then((ids) => {
      for (const id of ids) {
        if (deferWhileInteracting(id)) {
          continue;
        }
        whenIdle(() => void syncTabletop(id));
      }
    });
  };

  const intervalId = window.setInterval(syncAllDirty, BACKGROUND_SYNC_INTERVAL_MS);
  window.addEventListener("online", syncAllDirty);
  const stopListening = onBackgroundWorkReleased((ids) => {
    for (const id of ids) {
      whenIdle(() => void syncTabletop(id));
    }
  });

  return () => {
    window.clearInterval(intervalId);
    window.removeEventListener("online", syncAllDirty);
    stopListening();
    backgroundSyncActive = false;
  };
}
