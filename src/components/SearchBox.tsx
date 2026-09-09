import { cn } from "@/helpers/cn";
import { LuSearch } from "react-icons/lu";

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
      className={cn(
        "flex h-9 min-w-60 flex-1 items-center gap-2.5 rounded-md border border-line-strong bg-ink-900 px-3 transition-colors focus-within:border-tally-500",
        className,
      )}
    >
      <LuSearch size={14} className="text-ink-500" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(event) => onValueChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-500"
      />
    </div>
  );
}
