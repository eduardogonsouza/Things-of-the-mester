import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/helpers/cn";
import { RECESS_SURFACE } from "@/components/surfaces";

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23868694' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

export function NativeSelect({ className, style, ...props }: ComponentProps<"select">) {
  const chevron: CSSProperties = {
    backgroundImage: CHEVRON,
    backgroundRepeat: "no-repeat",
    backgroundPosition: "right 10px center",
    ...style,
  };

  return (
    <select
      data-slot="native-select"
      style={chevron}
      className={cn(
        "h-9 w-full min-w-0 appearance-none rounded-lg py-1 pr-8 pl-3 text-sm",
        RECESS_SURFACE,
        className,
      )}
      {...props}
    />
  );
}
