import * as React from "react"
import { cn } from "@/lib/utils"

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      className={cn(
        "text-xs font-semibold leading-none text-foreground select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-75",
        className
      )}
      {...props}
    />
  )
}

export { Label }
