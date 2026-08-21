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
