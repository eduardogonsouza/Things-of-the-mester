import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

const BADGE_VARIANTS = {
  default: "bg-tally-500/15 text-tally-300",
  secondary: "bg-white/[0.07] text-ink-200",
  destructive: "bg-alarm-500/15 text-alarm-400",
  outline: "text-ink-300 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]",
  ghost: "text-ink-400",
  signal: "bg-signal-500/15 text-signal-500",
  veil: "bg-veil-400/15 text-veil-400",
} as const;

export type BadgeVariant = keyof typeof BADGE_VARIANTS;

const BADGE_BASE =
  "inline-flex h-[22px] w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-md px-2 text-xs font-medium tracking-[-0.005em] whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3";

export function badgeVariants({
  variant,
  className,
}: { variant?: BadgeVariant | null; className?: string } = {}): string {
  return cn(BADGE_BASE, BADGE_VARIANTS[variant ?? "default"], className);
}

export type BadgeProps = ComponentProps<"span"> & { variant?: BadgeVariant };

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-variant={variant}
      className={badgeVariants({ variant, className })}
      {...props}
    />
  );
}
