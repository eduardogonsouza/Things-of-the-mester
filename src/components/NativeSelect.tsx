import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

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
