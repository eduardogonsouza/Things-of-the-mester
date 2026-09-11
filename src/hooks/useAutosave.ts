import { useEffect, useRef } from "react";

const AUTOSAVE_DELAY_MS = 600;

export function useAutosave<T extends object>(
  draft: T,
  dirty: boolean,
  save: (draft: T) => void,
) {
  const pending = useRef<T | null>(null);
  const lastSaved = useRef<T | null>(null);
  const latestSave = useRef(save);

  useEffect(() => {
    latestSave.current = save;
  });

  function flush() {
    const value = pending.current;
    pending.current = null;
    if (value === null || Object.is(value, lastSaved.current)) return;
    lastSaved.current = value;
    latestSave.current(value);
  }

  useEffect(() => {
    if (!dirty) {
      pending.current = null;
      return;
    }
    pending.current = draft;
    const timer = setTimeout(flush, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, dirty]);

  useEffect(() => () => flush(), []);
}
