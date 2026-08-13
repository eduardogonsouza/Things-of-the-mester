/**
 * Interaction gate for background work (Fase 6.1 / 6.4).
 *
 * The background sync timer fires every 120s regardless of what the user is
 * doing, so it could start uploading assets and snapshots in the middle of a
 * drag. This module lets the editor declare "a gesture is in flight" without the
 * editor having to depend on the sync engine, and without the sync engine having
 * to know anything about the editor.
 *
 * Work requested while suspended is not dropped — it is remembered and released
 * as soon as the last gesture ends.
 */

let suspensions = 0;
const deferred = new Set<string>();
const releaseListeners = new Set<(tabletopIds: string[]) => void>();

export function suspendBackgroundWork(): void {
  suspensions += 1;
}

export function resumeBackgroundWork(): void {
  suspensions = Math.max(0, suspensions - 1);
  if (suspensions > 0) {
    return;
  }

  if (deferred.size === 0) {
    return;
  }

  const released = [...deferred];
  deferred.clear();
  for (const listener of releaseListeners) {
    listener(released);
  }
}

export function isBackgroundWorkSuspended(): boolean {
  return suspensions > 0;
}

/**
 * Records that `tabletopId` needs syncing once the current gesture ends.
 * Returns true when the work was deferred, false when it may run right now.
 */
export function deferWhileInteracting(tabletopId: string): boolean {
  if (suspensions === 0) {
    return false;
  }
  deferred.add(tabletopId);
  return true;
}

export function onBackgroundWorkReleased(
  listener: (tabletopIds: string[]) => void,
): () => void {
  releaseListeners.add(listener);
  return () => releaseListeners.delete(listener);
}
