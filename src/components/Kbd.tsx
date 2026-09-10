import type { ReactNode } from "react";

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="numeral inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-ink-800 px-1.5 text-micro text-ink-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),inset_0_0_0_1px_rgba(255,255,255,0.08),0_1px_0_0_rgba(0,0,0,0.7)]">
      {children}
    </kbd>
  );
}
