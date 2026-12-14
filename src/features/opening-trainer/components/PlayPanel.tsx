import { LabelBadge } from '@/features/game-review'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { MoveLabel, Opening } from '@/shared/types/chess'

type Props = {
  opening: Opening | null
  message: string
  /** Label langkah terakhir pengguna. */
  last: { label: MoveLabel } | null
  busy: boolean
  canHint: boolean
  canUndo: boolean
  onHint: () => void
  onUndo: () => void
  onSurrender: () => void
}

export function PlayPanel({ opening, message, last, busy, canHint, canUndo, onHint, onUndo, onSurrender }: Props) {
  return (
    <div className="card coach-panel">
      <div className="coach-head">
        {opening && <OpeningBadge opening={opening} />}
        <span className="mono">{busy ? 'Lawan berpikir…' : 'Giliranmu'}</span>
        {last && <LabelBadge label={last.label} />}
      </div>
      <p className="coach-message" aria-live="polite" aria-busy={busy}>{message}</p>
      <div className="coach-actions">
        <Button variant="outline" onClick={onHint} disabled={!canHint}>Petunjuk</Button>
        <Button variant="outline" onClick={onUndo} disabled={!canUndo}>Ulangi langkah</Button>
        <Button variant="secondary" onClick={onSurrender}>Menyerah</Button>
      </div>
    </div>
  )
}
