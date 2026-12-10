import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-all outline-none select-none cursor-pointer focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--cb-pill)] text-[var(--cb-on-pill)] hover:bg-[color-mix(in_srgb,var(--cb-pill)_84%,var(--cb-primary))]",
        outline:
          "border-[var(--cb-line-2)] bg-[var(--cb-glass-2)] text-[var(--cb-text)] hover:bg-[var(--cb-glass-3)] aria-expanded:bg-[var(--cb-glass-3)]",
        secondary:
          "bg-[var(--cb-well)] text-[var(--cb-text)] hover:bg-[var(--cb-line)] aria-expanded:bg-[var(--cb-line)]",
        ghost:
          "text-[var(--cb-muted)] hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)] aria-expanded:bg-[var(--cb-well)]",
        destructive:
          "border-[color-mix(in_srgb,var(--cb-down)_28%,transparent)] bg-[var(--cb-down-soft)] text-[var(--cb-down)] hover:bg-[var(--cb-down)] hover:text-white focus-visible:border-destructive/50 focus-visible:ring-destructive/30",
        link: "text-[var(--cb-primary-ink)] underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8.5 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6.5 gap-1 rounded-full px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7.5 gap-1.5 rounded-full px-3 text-[0.8rem] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-8.5",
        "icon-xs":
          "size-6.5 rounded-full [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7.5 rounded-full",
        "icon-lg": "size-9.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-size={size ?? "default"}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
