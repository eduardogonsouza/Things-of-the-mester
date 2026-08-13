import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let listening = false;

function visibleSnapshot(): boolean {
  return (
    typeof document === "undefined" || document.visibilityState !== "hidden"
  );
}

function publishVisibility(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!listening && typeof document !== "undefined") {
    listening = true;
    document.addEventListener("visibilitychange", publishVisibility);
  }

  return () => {
    listeners.delete(listener);
    if (listening && listeners.size === 0 && typeof document !== "undefined") {
      listening = false;
      document.removeEventListener("visibilitychange", publishVisibility);
    }
  };
}

export function useDocumentVisible(enabled: boolean): boolean {
  const visible = useSyncExternalStore(subscribe, visibleSnapshot, () => true);
  return enabled ? visible : true;
}
