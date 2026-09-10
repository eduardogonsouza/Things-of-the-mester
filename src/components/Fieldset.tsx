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
    "flex flex-col gap-4 rounded-xl bg-ink-900 p-5",
    tone === "danger"
      ? "shadow-[inset_0_0_0_1px_rgba(226,72,61,0.4)]"
      : "shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06),0_1px_2px_0_rgba(0,0,0,0.4)]",
    className,
  );

  const body = (
    <>
      <header className="flex flex-col gap-1.5">
        <h2
          className={cn(
            "eyebrow",
            tone === "danger" ? "text-alarm-400" : "text-ink-400",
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
