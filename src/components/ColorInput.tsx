import type { ComponentProps } from "react";
import { cn } from "@/helpers/cn";
import { RECESS_SURFACE } from "@/components/surfaces";

export function ColorInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      type="color"
      data-slot="color-input"
      className={cn(
        "h-9 w-full cursor-pointer rounded-lg p-1.5",
        RECESS_SURFACE,
        "[&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_1px_2px_0_rgba(0,0,0,0.6)] [&::-webkit-color-swatch-wrapper]:p-0",
        "[&::-moz-color-swatch]:rounded-sm [&::-moz-color-swatch]:border-0",
        className,
      )}
      {...props}
    />
  );
}
