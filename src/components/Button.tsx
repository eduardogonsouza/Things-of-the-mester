import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

const BUTTON_BASE =
  "relative inline-flex shrink-0 items-center justify-center whitespace-nowrap select-none rounded-md text-sm font-medium tracking-[-0.005em] transition-[background-color,color,box-shadow,transform] duration-150 ease-cine outline-none active:translate-y-px active:duration-75 active:ease-key disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

const KEY_REST =
  "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.11),inset_0_0_0_1px_rgba(255,255,255,0.07),0_1px_0_0_rgba(0,0,0,0.6),0_2px_5px_-2px_rgba(0,0,0,0.65)]";
const KEY_PRESS = "active:shadow-key-pressed";
const KEY_FOCUS = "focus-visible:shadow-focus-key";
const FLAT_FOCUS = "focus-visible:shadow-focus";

const BUTTON_VARIANTS = {
  default: cn(
    "bg-tally-500 text-tally-ink hover:bg-tally-400",
    "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.24),inset_0_0_0_1px_rgba(47,77,187,0.9),0_1px_0_0_rgba(0,0,0,0.6),0_2px_5px_-2px_rgba(0,0,0,0.65)]",
    "hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3),inset_0_0_0_1px_rgba(65,105,225,0.9),0_1px_0_0_rgba(0,0,0,0.6),0_3px_9px_-3px_rgba(0,0,0,0.7)]",
    "active:shadow-[inset_0_2px_5px_0_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(47,77,187,0.9)]",
    KEY_FOCUS,
  ),
  tally: cn(
    "bg-tally-500 text-tally-ink hover:bg-tally-400",
    "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.24),inset_0_0_0_1px_rgba(65,105,225,0.9),0_0_0_3px_rgba(65,105,225,0.24),0_1px_0_0_rgba(0,0,0,0.6),0_2px_5px_-2px_rgba(0,0,0,0.65)]",
    "hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3),inset_0_0_0_1px_rgba(138,164,255,0.9),0_0_0_4px_rgba(65,105,225,0.32),0_1px_0_0_rgba(0,0,0,0.6),0_3px_9px_-3px_rgba(0,0,0,0.7)]",
    "active:shadow-[inset_0_2px_5px_0_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(47,77,187,0.9),0_0_0_3px_rgba(65,105,225,0.24)]",
    KEY_FOCUS,
  ),
  outline: cn(
    "bg-white/[0.05] text-ink-100 hover:bg-white/[0.09] hover:text-paper aria-expanded:bg-white/[0.09] aria-expanded:text-paper",
    KEY_REST,
    KEY_PRESS,
    KEY_FOCUS,
  ),
  secondary: cn(
    "bg-ink-750 text-ink-100 hover:bg-ink-700 hover:text-paper aria-expanded:bg-ink-700",
    KEY_REST,
    KEY_PRESS,
    KEY_FOCUS,
  ),
  ghost: cn(
    "bg-transparent text-ink-300 shadow-none hover:bg-white/[0.07] hover:text-paper aria-expanded:bg-white/[0.07] aria-expanded:text-paper",
    "active:bg-white/[0.04]",
    FLAT_FOCUS,
  ),
  destructive: cn(
    "bg-alarm-500/14 text-alarm-400 hover:bg-alarm-500 hover:text-paper",
    "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),inset_0_0_0_1px_rgba(226,72,61,0.45),0_1px_0_0_rgba(0,0,0,0.55),0_2px_5px_-2px_rgba(0,0,0,0.65)]",
    "hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),inset_0_0_0_1px_rgba(226,72,61,0.9),0_1px_0_0_rgba(0,0,0,0.55),0_3px_9px_-3px_rgba(0,0,0,0.7)]",
    "active:shadow-[inset_0_2px_5px_0_rgba(0,0,0,0.5),inset_0_0_0_1px_rgba(226,72,61,0.7)]",
    "focus-visible:shadow-alarm-focus",
  ),
  link: cn(
    "rounded-sm bg-transparent text-tally-400 underline-offset-4 shadow-none hover:text-tally-300 hover:underline active:translate-y-0",
    FLAT_FOCUS,
  ),
} as const;

const BUTTON_SIZES = {
  default: "h-9 gap-2 px-3.5",
  xs: "h-6 gap-1 rounded-sm px-2 text-xs",
  sm: "h-8 gap-1.5 px-3 text-xs",
  lg: "h-10 gap-2 px-4",
  icon: "size-9 gap-0 px-0",
  "icon-xs": "size-6 gap-0 rounded-sm px-0 [&_svg:not([class*='size-'])]:size-3.5",
  "icon-sm": "size-8 gap-0 px-0",
  "icon-lg": "size-10 gap-0 px-0",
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
