import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";

export type SwitchProps = Omit<ComponentProps<"button">, "onChange" | "value"> & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  size?: "sm" | "default";
};

export function Switch({
  className,
  checked = false,
  onCheckedChange,
  size = "default",
  disabled,
  onClick,
  ...props
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      data-slot="switch"
      data-size={size}
      aria-checked={checked}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onCheckedChange?.(!checked);
      }}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-[background-color,box-shadow] duration-200 ease-cine outline-none focus-visible:ring-2 focus-visible:ring-tally-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" ? "h-4 w-7" : "h-5 w-9",
        checked
          ? "bg-tally-500 shadow-[0_2px_10px_-2px_rgba(65,105,225,0.6)]"
          : "bg-white/[0.12] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]",
        className,
      )}
      {...props}
    >
      <span
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block rounded-full bg-paper shadow-[0_1px_2px_0_rgba(0,0,0,0.5)] transition-transform duration-200 ease-cine",
          size === "sm" ? "size-3" : "size-4",
          checked ? (size === "sm" ? "translate-x-3" : "translate-x-4") : "translate-x-0",
        )}
      />
    </button>
  );
}
