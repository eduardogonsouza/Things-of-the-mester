import { useCallback, useMemo, useState } from "react";

export function useSelection(availableIds: string[]) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const available = useMemo(() => new Set(availableIds), [availableIds]);

  const visible = useMemo(
    () => new Set(Array.from(selected).filter((id) => available.has(id))),
    [selected, available],
  );

  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);

  const selectAll = useCallback(() => setSelected(new Set(availableIds)), [availableIds]);

  return {
    selected: visible,
    count: visible.size,
    isSelected: (id: string) => visible.has(id),
    toggle,
    clear,
    selectAll,
    allSelected: availableIds.length > 0 && visible.size === availableIds.length,
  };
}
