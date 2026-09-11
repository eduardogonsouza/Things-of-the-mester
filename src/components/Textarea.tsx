import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";
import { RECESS_PLACEHOLDER, RECESS_SURFACE } from "@/components/surfaces";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-16 w-full rounded-lg px-3 py-2 text-sm disabled:cursor-not-allowed",
        RECESS_SURFACE,
        RECESS_PLACEHOLDER,
        className,
      )}
      {...props}
    />
  );
}
