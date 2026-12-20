import type { MoveLabel } from '@/shared/types/chess'
import { LABEL_META, labelBadgeSvg } from '../lib/labelMeta'

/** Lencana bulat ala chess.com. Nama label tersedia untuk pembaca layar dan tooltip. */
export function LabelBadge({ label }: { label: MoveLabel }) {
  const { name } = LABEL_META[label]
  return (
    <svg className="inline-block size-[1.6rem] flex-none align-middle" viewBox="-14 -14 28 28" role="img" aria-label={name}>
      <title>{name}</title>
      <g dangerouslySetInnerHTML={{ __html: labelBadgeSvg(label) }} />
    </svg>
  )
}
