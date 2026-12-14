import type { Opening } from '@/shared/types/chess'

/** Kode ECO dan nama bukaan; `null` berarti bukaan tidak dikenal. */
export function OpeningBadge({ opening }: { opening: Opening | null }) {
  if (!opening) return <span className="opening-badge">Bukaan tidak dikenal</span>
  return (
    <span className="opening-badge">
      <span className="mono">{opening.eco}</span> {opening.name}
    </span>
  )
}
