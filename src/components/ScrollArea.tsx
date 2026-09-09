import type { ComponentProps, Ref } from "react";
import { cn } from "@/helpers/cn";

export type ScrollAreaProps = ComponentProps<"div"> & {
  viewportRef?: Ref<HTMLDivElement>;
};

export function ScrollArea({
  className,
  children,
  viewportRef,
  ...props
}: ScrollAreaProps) {
  return (
    <div data-slot="scroll-area" className={cn("relative", className)} {...props}>
      <div
        ref={viewportRef}
        data-slot="scroll-area-viewport"
        className="size-full overflow-auto rounded-[inherit] outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-tally-500"
      >
        {children}
      </div>
    </div>
  );
}
