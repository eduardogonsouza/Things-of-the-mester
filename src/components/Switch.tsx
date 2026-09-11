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
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-[background-color,box-shadow] duration-200 ease-cine outline-none focus-visible:shadow-focus disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" ? "h-4 w-7" : "h-5 w-9",
        checked
          ? "bg-tally-600 shadow-[inset_0_2px_4px_0_rgba(0,0,0,0.5),inset_0_0_0_1px_rgba(65,105,225,0.95),inset_0_-1px_0_0_rgba(138,164,255,0.35)]"
          : "bg-black/40 shadow-recess",
        className,
      )}
      {...props}
    >
      <span
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block rounded-full transition-transform duration-200 ease-cine",
          "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_2px_0_rgba(0,0,0,0.7)]",
          checked ? "bg-paper" : "bg-ink-300",
          size === "sm" ? "size-3" : "size-4",
          checked ? (size === "sm" ? "translate-x-3" : "translate-x-4") : "translate-x-0",
        )}
      />
    </button>
  );
}
