import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/shared/lib/utils"

/*
 * Tombol ala Duolingo: bantalan tebal, sudut membulat, dan lip tanpa blur di bawah
 * berwarna senada (--lip-color, diatur per varian). Saat ditekan, badan tombol turun
 * setinggi lip dan lip menghilang, seolah tombol fisik.
 * Nilai bentuk (--radius-ui, --lip, --press-ms) ada di src/styles/theme.css.
 */
const buttonVariants = cva(
  [
    "group/button relative inline-flex shrink-0 items-center justify-center gap-1.5",
    "rounded-[var(--radius-ui)] border-2",
    "text-sm font-extrabold uppercase tracking-wide whitespace-nowrap select-none outline-none",
    "shadow-[0_var(--lip)_0_0_var(--lip-color)]",
    "transition-[translate,box-shadow,filter] duration-[var(--press-ms)] ease-out", // Tailwind v4 memakai properti `translate`, bukan `transform`
    "hover:brightness-105",
    "active:translate-y-[var(--lip)] active:shadow-none active:brightness-100",
    // Disabled: tetap setinggi tombol aktif (lip tidak hilang), hanya diredam.
    "disabled:pointer-events-none disabled:saturate-50 disabled:opacity-55",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        default: "border-accent bg-primary text-primary-foreground [--lip-color:var(--color-accent-lip)]",
        outline: "border-line bg-white text-ink [--lip-color:var(--color-line)]",
        selected: "border-accent bg-soft text-soft-ink [--lip-color:var(--color-accent)]",
        secondary: "border-line bg-secondary text-secondary-foreground [--lip-color:var(--color-line)]",
        destructive: "border-alert bg-destructive text-foreground [--lip-color:var(--color-alert)]",
      },
      size: {
        default: "h-11 px-4",
        sm: "h-11 px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "size-11",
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
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
