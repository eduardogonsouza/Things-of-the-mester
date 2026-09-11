import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-black/25 shadow-recess", className)}
      {...props}
    />
  );
}
