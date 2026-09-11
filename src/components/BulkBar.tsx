import { Button } from "@/components/Button";
import { LuTrash2 } from "react-icons/lu";

export interface BulkBarProps {
  count: number;
  noun: string;
  pluralNoun: string;
  onSelectAll: () => void;
  onClear: () => void;
  onDelete: () => void;
}

export function BulkBar({
  count,
  noun,
  pluralNoun,
  onSelectAll,
  onClear,
  onDelete,
}: BulkBarProps) {
  return (
    <div
      role="status"
      className="sticky bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-lg bg-ink-800 py-2.5 pr-2.5 pl-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18),0_28px_64px_-20px_rgba(0,0,0,0.95)]"
    >
      <span className="flex items-baseline gap-1.5">
        <span className="numeral text-sm text-paper">{count}</span>
        <span className="eyebrow text-ink-400">{count === 1 ? noun : pluralNoun}</span>
      </span>
      <Button variant="ghost" size="sm" onClick={onSelectAll}>
        Selecionar tudo
      </Button>
      <Button variant="ghost" size="sm" onClick={onClear}>
        Limpar
      </Button>
      <Button variant="destructive" size="sm" className="ml-auto" onClick={onDelete}>
        <LuTrash2 size={14} />
        Excluir
      </Button>
    </div>
  );
}
