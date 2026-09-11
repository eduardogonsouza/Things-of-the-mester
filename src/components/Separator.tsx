import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

export type SeparatorProps = ComponentProps<"div"> & {
  orientation?: "horizontal" | "vertical";
};

export function Separator({
  className,
  orientation = "horizontal",
  ...props
}: SeparatorProps) {
  return (
    <div
      data-slot="separator"
      data-orientation={orientation}
      role="separator"
      aria-orientation={orientation}
      className={cn(
        "shrink-0 bg-black/50",
        orientation === "vertical"
          ? "w-px self-stretch shadow-[1px_0_0_0_rgba(255,255,255,0.07)]"
          : "h-px w-full shadow-[0_1px_0_0_rgba(255,255,255,0.07)]",
        className,
      )}
      {...props}
    />
  );
}
