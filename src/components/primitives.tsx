import type { ComponentProps, FormEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SearchGlyph, TrashIcon } from "../features/campaigns/glyphs";

export function Fieldset({
  title,
  note,
  tone = "default",
  onSubmit,
  className,
  children,
}: {
  title: string;
  note?: ReactNode;
  tone?: "default" | "danger";
  onSubmit?: (event: FormEvent) => void;
  className?: string;
  children: ReactNode;
}) {
  const shell = cn(
    "flex flex-col gap-4 rounded-lg border bg-ink-900 p-5",
    tone === "danger" ? "border-alarm-500/40" : "border-line-soft",
    className,
  );

  const body = (
    <>
      <header className="flex flex-col gap-1.5">
        <h2
          className={cn(
            "eyebrow",
            tone === "danger" ? "text-alarm-400" : "text-tally-400",
          )}
        >
          {title}
        </h2>
        {note ? <p className="max-w-[68ch] text-sm text-ink-400">{note}</p> : null}
      </header>
      {children}
    </>
  );

  if (onSubmit) {
    return (
      <form className={shell} onSubmit={onSubmit}>
        {body}
      </form>
    );
  }
  return <section className={shell}>{body}</section>;
}

export function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium tracking-[0.01em] text-ink-200"
      >
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-ink-500">{hint}</p> : null}
    </div>
  );
}

export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-md border border-line-strong bg-ink-900 px-2.5 text-sm text-paper outline-none transition-colors focus-visible:border-tally-500",
        className,
      )}
      {...props}
    />
  );
}

export function SwitchRow({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-line-soft bg-ink-850 px-3.5 py-2.5">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm text-ink-100">{label}</span>
        {hint ? <span className="text-xs text-ink-500">{hint}</span> : null}
      </span>
      {children}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="numeral inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-line-strong bg-ink-850 px-1.5 text-micro text-ink-200">
      {children}
    </kbd>
  );
}

export function Avatar({
  initial,
  size = "md",
}: {
  initial: string;
  size?: "md" | "lg";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-sm bg-tally-500 font-cond font-bold text-tally-ink",
        size === "lg" ? "size-12 text-xl" : "size-7 text-sm",
      )}
    >
      {initial}
    </span>
  );
}

export function SearchBox({
  value,
  onValueChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-9 min-w-60 flex-1 items-center gap-2.5 rounded-md border border-line-strong bg-ink-900 px-3 transition-colors focus-within:border-tally-500",
        className,
      )}
    >
      <SearchGlyph size={14} className="text-ink-500" />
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

export function ColorInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      type="color"
      className={cn(
        "h-9 w-full cursor-pointer rounded-md border border-line-strong bg-ink-900 p-1 outline-none transition-colors focus-visible:border-tally-500",
        className,
      )}
      {...props}
    />
  );
}

export function BulkBar({
  count,
  noun,
  pluralNoun,
  onSelectAll,
  onClear,
  onDelete,
}: {
  count: number;
  noun: string;
  pluralNoun: string;
  onSelectAll: () => void;
  onClear: () => void;
  onDelete: () => void;
}) {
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
        <TrashIcon size={14} />
        Excluir
      </Button>
    </div>
  );
}
