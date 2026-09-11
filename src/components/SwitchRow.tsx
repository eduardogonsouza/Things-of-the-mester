import type { ReactNode } from "react";

export interface SwitchRowProps {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}

export function SwitchRow({ label, hint, children }: SwitchRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-line-soft bg-ink-850 px-3.5 py-2.5">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm text-ink-100">{label}</span>
        {hint ? <span className="text-xs text-ink-400">{hint}</span> : null}
      </span>
      {children}
    </div>
  );
}
