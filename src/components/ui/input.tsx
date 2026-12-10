import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-[14px] border border-[var(--cb-line-2)] bg-[var(--cb-glass-2)] px-3 py-1 text-base text-[var(--cb-text)] shadow-xs transition-[border-color,background-color,box-shadow] outline-none hover:bg-[var(--cb-glass-3)] file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-[var(--cb-faint)] focus-visible:border-[var(--cb-text)] focus-visible:ring-2 focus-visible:ring-[var(--cb-primary)]/25 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
