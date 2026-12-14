import type { MoveLabel } from '@/shared/types/chess'
import { LABEL_META } from '../lib/labelMeta'

/** Simbol + warna. Nama label tersedia untuk pembaca layar dan tooltip. */
export function LabelBadge({ label }: { label: MoveLabel }) {
  const { symbol, name } = LABEL_META[label]
  return (
    <span className={`label label-${label}`} role="img" aria-label={name} title={name}>
      {symbol}
    </span>
  )
}
