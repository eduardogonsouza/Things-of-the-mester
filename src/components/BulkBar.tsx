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
      className="tally-bar sticky bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-line-strong bg-ink-800 py-2.5 pr-2.5 pl-4 shadow-pop"
    >
      <span className="eyebrow text-tally-400">
        {count} {count === 1 ? noun : pluralNoun}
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
