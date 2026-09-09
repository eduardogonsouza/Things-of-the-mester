import {
  createContext,
  useContext,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/helpers/cn";

type ToggleGroupContextValue = {
  value: string[];
  onValueChange?: (value: string[]) => void;
  size: "default" | "sm" | "lg";
  variant: "default" | "outline";
  spacing: number;
  orientation: "horizontal" | "vertical";
};

const ToggleGroupContext = createContext<ToggleGroupContextValue>({
  value: [],
  size: "default",
  variant: "default",
  spacing: 2,
  orientation: "horizontal",
});

export type ToggleGroupProps = Omit<ComponentProps<"div">, "onChange"> & {
  value?: string[];
  onValueChange?: (value: string[]) => void;
  size?: "default" | "sm" | "lg";
  variant?: "default" | "outline";
  spacing?: number;
  orientation?: "horizontal" | "vertical";
  children?: ReactNode;
};

export function ToggleGroup({
  className,
  value = [],
  onValueChange,
  size = "default",
  variant = "default",
  spacing = 2,
  orientation = "horizontal",
  style,
  children,
  ...props
}: ToggleGroupProps) {
  return (
    <div
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      data-orientation={orientation}
      role="group"
      style={{ gap: `calc(var(--spacing) * ${Math.max(spacing, 1)})`, ...style } as CSSProperties}
      className={cn(
        "group/toggle-group flex w-fit items-center rounded-[10px] bg-white/[0.05] p-1",
        orientation === "vertical" ? "flex-col items-stretch" : "flex-row",
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider
        value={{ value, onValueChange, size, variant, spacing, orientation }}
      >
        {children}
      </ToggleGroupContext.Provider>
    </div>
  );
}

const ITEM_SIZES = {
  default: "h-7 min-w-7 px-3",
  sm: "h-6 min-w-6 px-2.5",
  lg: "h-8 min-w-8 px-3.5",
} as const;

export type ToggleGroupItemProps = ComponentProps<"button"> & {
  value: string;
};

export function ToggleGroupItem({
  className,
  value,
  children,
  onClick,
  ...props
}: ToggleGroupItemProps) {
  const group = useContext(ToggleGroupContext);
  const selected = group.value.includes(value);

  return (
    <button
      type="button"
      data-slot="toggle-group-item"
      data-variant={group.variant}
      data-size={group.size}
      data-spacing={group.spacing}
      aria-pressed={selected}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        group.onValueChange?.(selected ? [] : [value]);
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-xs font-medium tracking-[-0.005em] whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 ease-cine outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-tally-500/60 disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        ITEM_SIZES[group.size],
        selected
          ? "bg-ink-700 text-paper shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_1px_3px_0_rgba(0,0,0,0.45)]"
          : "bg-transparent text-ink-400 hover:text-ink-100",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
