import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mester-performance-mode";

function readPerformanceMode(): boolean {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (stored === "low") {
      return true;
    }
    if (stored === "full") {
      return false;
    }
  } catch {

  }

return false;
}

export function usePerformanceMode(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabledState] = useState(readPerformanceMode);

  const setEnabled = useCallback((nextEnabled: boolean) => {
    setEnabledState(nextEnabled);
    try {
      globalThis.localStorage?.setItem(
        STORAGE_KEY,
        nextEnabled ? "low" : "full",
      );
    } catch {

    }
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setEnabledState(readPerformanceMode());
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return [enabled, setEnabled];
}
