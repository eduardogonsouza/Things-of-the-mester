import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-lg bg-white/[0.06]", className)}
      {...props}
    />
  );
}
