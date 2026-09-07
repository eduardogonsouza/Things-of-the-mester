import { useCallback, useSyncExternalStore } from "react";

export type Density = "compact" | "default" | "cozy";

export interface Preferences {
  density: Density;
  railCollapsed: boolean;
  confirmDelete: boolean;
}

const STORAGE_KEY = "mester:preferences:v1";

const defaults: Preferences = {
  density: "default",
  railCollapsed: false,
  confirmDelete: true,
};

function read(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      density: parsed.density ?? defaults.density,
      railCollapsed: parsed.railCollapsed ?? defaults.railCollapsed,
      confirmDelete: parsed.confirmDelete ?? defaults.confirmDelete,
    };
  } catch {
    return defaults;
  }
}

let current: Preferences = defaults;
let hydrated = false;
const listeners = new Set<() => void>();

function apply(preferences: Preferences): void {
  document.documentElement.dataset.density = preferences.density;
}

function ensureHydrated(): Preferences {
  if (!hydrated) {
    hydrated = true;
    current = read();
    apply(current);
  }
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): Preferences {
  return ensureHydrated();
}

function getServerSnapshot(): Preferences {
  return defaults;
}

export function updatePreferences(patch: Partial<Preferences>): void {
  const next = { ...ensureHydrated(), ...patch };
  current = next;
  apply(next);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
  }
  for (const listener of listeners) listener();
}

export function usePreferences() {
  const preferences = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const update = useCallback(
    (patch: Partial<Preferences>) => updatePreferences(patch),
    [],
  );

  return { preferences, update };
}
