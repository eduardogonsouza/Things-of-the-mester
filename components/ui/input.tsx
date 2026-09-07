import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-md border border-line-strong bg-ink-900 px-2.5 py-1 text-base text-paper transition-[color,border-color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-ink-400 hover:border-line-strong focus-visible:border-tally-500 focus-visible:ring-2 focus-visible:ring-tally-500/25 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-alarm-500 aria-invalid:ring-2 aria-invalid:ring-alarm-500/25 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
