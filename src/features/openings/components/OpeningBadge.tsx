import { badge } from '@/shared/lib/ui'
import type { Opening } from '@/shared/types/chess'

/** Kode ECO dan nama bukaan; `null` berarti bukaan tidak dikenal. */
export function OpeningBadge({ opening }: { opening: Opening | null }) {
  if (!opening) return <span className={badge}>Bukaan tidak dikenal</span>
  return (
    <span className={badge}>
      <span className="rounded-xs border-2 border-ink bg-accent px-[.3rem] font-mono">{opening.eco}</span> {opening.name}
    </span>
  )
}
