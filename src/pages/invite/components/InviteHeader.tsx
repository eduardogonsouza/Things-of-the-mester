import type { ReactNode } from "react";

const EYEBROW_TONE = {
  neutral: "text-ink-400",
  signal: "text-signal-500",
} as const;

export function InviteHeader({
  eyebrow,
  title,
  tone = "neutral",
  children,
}: {
  eyebrow: string;
  title: string;
  tone?: keyof typeof EYEBROW_TONE;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-2">
      <span className={`eyebrow ${EYEBROW_TONE[tone]}`}>{eyebrow}</span>
      <h1 className="font-cond text-2xl leading-tight font-bold tracking-[0.01em] text-balance break-words text-paper uppercase">
        {title}
      </h1>
      {children}
    </header>
  );
}
