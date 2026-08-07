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
    // A detecção automática continua funcionando sem armazenamento local.
  }

  // Instalações novas começam leves. A preferência por qualidade total pode
  // ser ativada no topo e permanece salva para as próximas sessões.
  return true;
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
      // O modo ainda vale para a janela atual quando o storage está indisponível.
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
