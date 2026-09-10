import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";
import { RECESS_PLACEHOLDER, RECESS_SURFACE } from "@/components/surfaces";

export function Input({ className, type, ...props }: ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-lg px-3 py-1 text-sm disabled:cursor-not-allowed",
        RECESS_SURFACE,
        RECESS_PLACEHOLDER,
        className,
      )}
      {...props}
    />
  );
}
