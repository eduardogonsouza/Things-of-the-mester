import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

export function Input({ className, type, ...props }: ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-lg bg-white/[0.04] px-3 py-1 text-sm text-paper shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] transition-[background-color,box-shadow] duration-150 outline-none placeholder:text-ink-500 hover:bg-white/[0.06] focus-visible:bg-white/[0.07] focus-visible:shadow-[inset_0_0_0_1px_rgba(65,105,225,0.9),0_0_0_3px_rgba(65,105,225,0.18)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:shadow-[inset_0_0_0_1px_rgba(226,72,61,0.9),0_0_0_3px_rgba(226,72,61,0.18)]",
        className,
      )}
      {...props}
    />
  );
}
