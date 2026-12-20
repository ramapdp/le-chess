import { badge } from '@/shared/lib/ui'
import type { Opening } from '@/shared/types/chess'
import { tr } from '@/shared/i18n'

/** Kode ECO dan nama bukaan; `null` berarti bukaan tidak dikenal. */
export function OpeningBadge({ opening }: { opening: Opening | null }) {
  if (!opening) return <span className={badge}>{tr('Bukaan tidak dikenal')}</span>
  return (
    <span className={badge}>
      <span className="rounded-xs border-2 border-line bg-soft px-[.3rem] font-mono">{opening.eco}</span> {opening.name}
    </span>
  )
}
