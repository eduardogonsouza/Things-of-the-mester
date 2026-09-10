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

const THUMB_SIZE = 16;

const TRACK = [
  "[&::-webkit-slider-runnable-track]:h-1.5",
  "[&::-webkit-slider-runnable-track]:rounded-full",
  "[&::-webkit-slider-runnable-track]:bg-black/55",
  "[&::-webkit-slider-runnable-track]:shadow-recess-deep",
  "[&::-webkit-slider-runnable-track]:bg-[linear-gradient(var(--color-tally-500),var(--color-tally-500))]",
  "[&::-webkit-slider-runnable-track]:bg-no-repeat",
  "[&::-webkit-slider-runnable-track]:[background-size:var(--track-fill)_100%]",
  "[&::-moz-range-track]:h-1.5",
  "[&::-moz-range-track]:rounded-full",
  "[&::-moz-range-track]:bg-black/55",
  "[&::-moz-range-track]:shadow-recess-deep",
  "[&::-moz-range-progress]:h-1.5",
  "[&::-moz-range-progress]:rounded-full",
  "[&::-moz-range-progress]:bg-tally-500",
].join(" ");

const THUMB = [
  "[&::-webkit-slider-thumb]:-mt-[5px]",
  "[&::-webkit-slider-thumb]:size-4",
  "[&::-webkit-slider-thumb]:appearance-none",
  "[&::-webkit-slider-thumb]:rounded-full",
  "[&::-webkit-slider-thumb]:bg-paper",
  "[&::-webkit-slider-thumb]:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_3px_0_rgba(0,0,0,0.75)]",
  "[&::-webkit-slider-thumb]:transition-[box-shadow]",
  "[&::-webkit-slider-thumb]:duration-150",
  "hover:[&::-webkit-slider-thumb]:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_0_0_5px_rgba(65,105,225,0.22),0_1px_3px_0_rgba(0,0,0,0.75)]",
  "focus-visible:[&::-webkit-slider-thumb]:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_0_0_5px_rgba(65,105,225,0.5),0_1px_3px_0_rgba(0,0,0,0.75)]",
  "active:[&::-webkit-slider-thumb]:shadow-[inset_0_1px_2px_0_rgba(0,0,0,0.35),0_0_0_5px_rgba(65,105,225,0.3)]",
  "[&::-moz-range-thumb]:size-4",
  "[&::-moz-range-thumb]:appearance-none",
  "[&::-moz-range-thumb]:rounded-full",
  "[&::-moz-range-thumb]:border-0",
  "[&::-moz-range-thumb]:bg-paper",
  "[&::-moz-range-thumb]:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_3px_0_rgba(0,0,0,0.75)]",
  "[&::-moz-range-thumb]:transition-[box-shadow]",
  "hover:[&::-moz-range-thumb]:shadow-[0_0_0_5px_rgba(65,105,225,0.22),0_1px_3px_0_rgba(0,0,0,0.75)]",
  "focus-visible:[&::-moz-range-thumb]:shadow-[0_0_0_5px_rgba(65,105,225,0.5),0_1px_3px_0_rgba(0,0,0,0.75)]",
].join(" ");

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

  const trackStyle = {
    "--track-fill": `calc(${filled}% + ${thumbOffset.toFixed(2)}px)`,
    ...style,
  } as CSSProperties;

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
        TRACK,
        THUMB,
        className,
      )}
      {...props}
    />
  );
}
