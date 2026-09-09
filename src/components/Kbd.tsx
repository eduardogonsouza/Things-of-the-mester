import type { ReactNode } from "react";

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="numeral inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-line-strong bg-ink-850 px-1.5 text-micro text-ink-200">
      {children}
    </kbd>
  );
}
