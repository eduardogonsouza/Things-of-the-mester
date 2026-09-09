import type { FormEvent, ReactNode } from "react";
import { cn } from "@/helpers/cn";

export interface FieldsetProps {
  title: string;
  note?: ReactNode;
  tone?: "default" | "danger";
  onSubmit?: (event: FormEvent) => void;
  className?: string;
  children: ReactNode;
}

export function Fieldset({
  title,
  note,
  tone = "default",
  onSubmit,
  className,
  children,
}: FieldsetProps) {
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
