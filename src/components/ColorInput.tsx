import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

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
