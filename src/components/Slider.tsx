import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/helpers/cn";

type SliderValue = number | number[];

export type SliderProps = Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "type" | "min" | "max" | "step"
> & {
  value?: SliderValue;
  onValueChange?: (value: SliderValue) => void;
  onValueCommitted?: (value: SliderValue) => void;
  min?: number;
  max?: number;
  step?: number;
};

const TRACK_HEIGHT = "6px";
const THUMB_SIZE = 16;

function firstNumber(value: SliderValue | undefined, fallback: number): number {
  if (typeof value === "number") return value;
  if (Array.isArray(value) && typeof value[0] === "number") return value[0];
  return fallback;
}

export function Slider({
  className,
  value,
  onValueChange,
  onValueCommitted,
  min = 0,
  max = 100,
  step = 1,
  disabled,
  style,
  onPointerUp,
  onKeyUp,
  ...props
}: SliderProps) {
  const current = firstNumber(value, min);
  const span = max - min;
  const percent = span > 0 ? ((current - min) / span) * 100 : 0;
  const filled = Math.min(100, Math.max(0, percent));

  const thumbOffset = (0.5 - filled / 100) * THUMB_SIZE;

  const trackStyle: CSSProperties = {
    backgroundImage:
      "linear-gradient(var(--color-tally-500), var(--color-tally-500)), linear-gradient(rgba(255,255,255,0.10), rgba(255,255,255,0.10))",
    backgroundSize: `calc(${filled}% + ${thumbOffset.toFixed(2)}px) ${TRACK_HEIGHT}, 100% ${TRACK_HEIGHT}`,
    backgroundPosition: "left center, left center",
    backgroundRepeat: "no-repeat",
    ...style,
  };

  return (
    <input
      type="range"
      data-slot="slider"
      min={min}
      max={max}
      step={step}
      value={current}
      disabled={disabled}
      onChange={(event) => onValueChange?.(Number(event.target.value))}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        onValueCommitted?.(Number(event.currentTarget.value));
      }}
      onKeyUp={(event) => {
        onKeyUp?.(event);
        onValueCommitted?.(Number(event.currentTarget.value));
      }}
      style={trackStyle}
      className={cn(
        "h-5 w-full cursor-pointer appearance-none bg-transparent outline-none disabled:pointer-events-none disabled:opacity-40",
        "[&::-webkit-slider-runnable-track]:h-5 [&::-webkit-slider-runnable-track]:bg-transparent",
        "[&::-webkit-slider-thumb]:mt-0.5 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-paper [&::-webkit-slider-thumb]:shadow-[0_1px_3px_0_rgba(0,0,0,0.55)] [&::-webkit-slider-thumb]:transition-shadow",
        "hover:[&::-webkit-slider-thumb]:shadow-[0_0_0_5px_rgba(65,105,225,0.22),0_1px_3px_0_rgba(0,0,0,0.55)] focus-visible:[&::-webkit-slider-thumb]:shadow-[0_0_0_5px_rgba(65,105,225,0.4),0_1px_3px_0_rgba(0,0,0,0.55)]",
        "[&::-moz-range-track]:h-5 [&::-moz-range-track]:bg-transparent",
        "[&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-paper",
        className,
      )}
      {...props}
    />
  );
}
