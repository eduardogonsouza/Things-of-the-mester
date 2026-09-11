import { cn } from "@/helpers/cn";
import { LuSearch, LuX } from "react-icons/lu";
import {
  RECESS_PLACEHOLDER,
  RECESS_SURFACE_WITHIN,
} from "@/components/surfaces";

export interface SearchBoxProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}

export function SearchBox({
  value,
  onValueChange,
  placeholder,
  label,
  className,
}: SearchBoxProps) {
  return (
    <div
      data-slot="search-box"
      className={cn(
        "flex h-9 min-w-60 flex-1 items-center gap-2.5 rounded-lg pr-1.5 pl-3",
        RECESS_SURFACE_WITHIN,
        className,
      )}
    >
      <LuSearch size={15} className="text-ink-400" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn(
          "min-w-0 flex-1 bg-transparent text-sm text-paper outline-none [&::-webkit-search-cancel-button]:appearance-none",
          RECESS_PLACEHOLDER,
        )}
      />
      <button
        type="button"
        aria-label="Limpar busca"
        hidden={value.length === 0}
        onClick={() => onValueChange("")}
        className="grid size-6 shrink-0 place-items-center rounded-sm text-ink-400 transition-[background-color,color,box-shadow] duration-150 ease-cine hover:bg-white/[0.08] hover:text-paper focus-visible:shadow-focus focus-visible:outline-none"
      >
        <LuX size={13} />
      </button>
    </div>
  );
}
