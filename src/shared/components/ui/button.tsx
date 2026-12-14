import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/shared/lib/utils"

/*
 * Tombol brutalism ala Duolingo: bantalan tebal, sudut membulat, border tinta,
 * dan lip hitam keras di bawah (tanpa blur). Saat ditekan, badan tombol turun
 * setinggi lip dan lip menghilang, seolah tombol fisik yang menempel ke papan.
 * Nilai bentuk (--radius-ui, --lip, --press-ms) ada di src/styles/theme.css.
 */
const buttonVariants = cva(
  [
    "group/button relative inline-flex shrink-0 items-center justify-center gap-1.5",
    "rounded-[var(--radius-ui)] border-[3px] border-[var(--color-ink)]",
    "text-sm font-extrabold uppercase tracking-wide whitespace-nowrap select-none outline-none",
    "shadow-[0_var(--lip)_0_0_var(--color-ink)]",
    "transition-[translate,box-shadow,filter] duration-[var(--press-ms)] ease-out", // Tailwind v4 memakai properti `translate`, bukan `transform`
    "hover:brightness-105",
    "active:translate-y-[var(--lip)] active:shadow-[0_0_0_0_var(--color-ink)] active:brightness-100",
    // Disabled: tetap setinggi tombol aktif (lip tidak hilang), hanya diredam: tinta samar + warna pucat, tanpa translate/opacity.
    "disabled:pointer-events-none disabled:saturate-50 disabled:border-[color-mix(in_oklab,var(--color-ink)_35%,transparent)] disabled:text-[color-mix(in_oklab,var(--color-ink)_45%,transparent)] disabled:shadow-[0_var(--lip)_0_0_color-mix(in_oklab,var(--color-ink)_35%,transparent)]",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        outline: "bg-background text-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-destructive text-foreground",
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
