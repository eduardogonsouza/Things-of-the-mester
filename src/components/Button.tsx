import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

const BUTTON_BASE =
  "relative inline-flex shrink-0 items-center justify-center rounded-lg text-sm font-medium tracking-[-0.005em] whitespace-nowrap transition-[background-color,color,box-shadow,transform,opacity] duration-150 ease-cine outline-none select-none focus-visible:ring-2 focus-visible:ring-tally-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

const BUTTON_VARIANTS = {
  default:
    "bg-tally-500 text-tally-ink shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_2px_10px_-2px_rgba(65,105,225,0.55)] hover:bg-tally-400 hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_4px_18px_-3px_rgba(65,105,225,0.7)]",
  tally:
    "bg-tally-500 text-tally-ink shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_0_0_3px_rgba(65,105,225,0.22),0_6px_24px_-4px_rgba(65,105,225,0.75)] hover:bg-tally-400 hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_0_4px_rgba(65,105,225,0.28),0_8px_30px_-4px_rgba(65,105,225,0.9)]",
  outline:
    "bg-white/[0.04] text-ink-100 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09)] hover:bg-white/[0.08] hover:text-paper hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] aria-expanded:bg-white/[0.08] aria-expanded:text-paper",
  secondary:
    "bg-ink-750 text-ink-100 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] hover:bg-ink-700 hover:text-paper aria-expanded:bg-ink-700",
  ghost:
    "bg-transparent text-ink-300 hover:bg-white/[0.06] hover:text-paper aria-expanded:bg-white/[0.06] aria-expanded:text-paper",
  destructive:
    "bg-alarm-500/12 text-alarm-400 hover:bg-alarm-500 hover:text-paper hover:shadow-[0_4px_18px_-3px_rgba(226,72,61,0.6)]",
  link: "bg-transparent text-tally-400 underline-offset-4 hover:underline hover:text-tally-300",
} as const;

const BUTTON_SIZES = {
  default: "h-9 gap-2 px-3.5",
  xs: "h-6 gap-1 rounded-md px-2 text-xs",
  sm: "h-8 gap-1.5 rounded-[7px] px-3 text-xs",
  lg: "h-10 gap-2 rounded-[10px] px-4",
  icon: "size-9 gap-0 px-0",
  "icon-xs": "size-6 gap-0 rounded-md px-0 [&_svg:not([class*='size-'])]:size-3.5",
  "icon-sm": "size-8 gap-0 rounded-[7px] px-0",
  "icon-lg": "size-10 gap-0 rounded-[10px] px-0",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

export interface ButtonVariantOptions {
  variant?: ButtonVariant | null;
  size?: ButtonSize | null;
  className?: string;
}

export function buttonVariants({
  variant,
  size,
  className,
}: ButtonVariantOptions = {}): string {
  return cn(
    BUTTON_BASE,
    BUTTON_VARIANTS[variant ?? "default"],
    BUTTON_SIZES[size ?? "default"],
    className,
  );
}

export type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  className,
  variant = "default",
  size = "default",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      data-slot="button"
      data-variant={variant}
      type={type}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}
