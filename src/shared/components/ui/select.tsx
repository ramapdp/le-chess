import { Select as Radix } from 'radix-ui'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { control } from '@/shared/lib/ui'
import { cn } from '@/shared/lib/utils'

type Props<K extends string> = {
  /** Nilai → label, tampil sesuai urutan kunci. */
  options: Record<K, string>
  /** `''` = belum ada pilihan, `placeholder` yang tampil. */
  value: K | ''
  onChange: (value: K) => void
  placeholder?: string
  id?: string
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
}

const scrollBtn = 'flex h-6 items-center justify-center text-soft-ink'

/** Dropdown bergaya aplikasi (pengganti <select> bawaan browser). Keyboard dan pembaca layar ditangani Radix. */
export function Select<K extends string>({ options, value, onChange, placeholder, id, className, ...aria }: Props<K>) {
  return (
    <Radix.Root value={value} onValueChange={(v) => onChange(v as K)}>
      <Radix.Trigger
        id={id}
        className={cn(control, 'flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 bg-white px-3 text-left font-bold text-ink hover:bg-paper data-[state=open]:border-accent', className)}
        {...aria}
      >
        <span className="truncate"><Radix.Value placeholder={placeholder} /></span>
        <Radix.Icon><ChevronDown size={18} strokeWidth={2.5} aria-hidden="true" /></Radix.Icon>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          position="popper"
          sideOffset={8}
          collisionPadding={8}
          className="z-[60] max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) overflow-hidden rounded-sm border-2 border-line bg-white text-ink shadow-lip"
        >
          <Radix.ScrollUpButton className={scrollBtn}><ChevronUp size={16} aria-hidden="true" /></Radix.ScrollUpButton>
          <Radix.Viewport className="p-1">
            {(Object.keys(options) as K[]).map((k) => (
              <Radix.Item
                key={k}
                value={k}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xs px-3 font-bold outline-none select-none data-[highlighted]:bg-paper data-[state=checked]:bg-soft data-[state=checked]:text-soft-ink"
              >
                <Radix.ItemText>{options[k]}</Radix.ItemText>
                <Radix.ItemIndicator><Check size={18} strokeWidth={3} aria-hidden="true" /></Radix.ItemIndicator>
              </Radix.Item>
            ))}
          </Radix.Viewport>
          <Radix.ScrollDownButton className={scrollBtn}><ChevronDown size={16} aria-hidden="true" /></Radix.ScrollDownButton>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
