import { useCallback, useEffect, useState } from "react";

export interface AsyncData<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Carrega dados de forma assincrona com recarga sob demanda.
 *
 * O contador de recarga existe para que `reload()` refaca a busca mesmo quando
 * nenhuma dependencia mudou, como depois de criar ou excluir um item.
 */
export function useAsyncData<T>(
  load: () => Promise<T>,
  dependencies: unknown[] = [],
): AsyncData<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    load()
      .then((result) => {
        if (!active) return;
        setData(result);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Nao foi possivel carregar os dados.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // `load` costuma ser uma funcao nova a cada render; as dependencias reais
    // sao declaradas pelo chamador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, ...dependencies]);

  return { data, loading, error, reload };
}
