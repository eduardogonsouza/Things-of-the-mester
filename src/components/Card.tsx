import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

export type CardProps = ComponentProps<"div"> & { size?: "default" | "sm" };

export function Card({ className, size = "default", ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(
        "group/card flex flex-col overflow-hidden rounded-xl bg-ink-900 text-sm text-ink-300 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),inset_0_0_0_1px_rgba(255,255,255,0.06),0_1px_0_0_rgba(0,0,0,0.55),0_3px_10px_-6px_rgba(0,0,0,0.9)] transition-[box-shadow,transform] duration-200 ease-cine hover:-translate-y-px hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(255,255,255,0.1),0_2px_0_0_rgba(0,0,0,0.6),0_14px_32px_-14px_rgba(0,0,0,0.95)]",
        size === "sm" ? "gap-3 py-4" : "gap-4 py-5",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "grid auto-rows-min items-start gap-1 px-5 group-data-[size=sm]/card:px-4",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "display-title text-lg text-paper group-data-[size=sm]/card:text-md",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-xs text-ink-400", className)}
      {...props}
    />
  );
}

export function CardAction({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-5 group-data-[size=sm]/card:px-4", className)}
      {...props}
    />
  );
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-5 group-data-[size=sm]/card:px-4", className)}
      {...props}
    />
  );
}
