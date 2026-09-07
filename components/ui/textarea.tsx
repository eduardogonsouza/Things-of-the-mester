import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-md border border-line-strong bg-ink-900 px-2.5 py-2 text-base text-paper transition-[color,border-color,box-shadow] outline-none placeholder:text-ink-400 focus-visible:border-tally-500 focus-visible:ring-2 focus-visible:ring-tally-500/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-alarm-500 aria-invalid:ring-2 aria-invalid:ring-alarm-500/25 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
