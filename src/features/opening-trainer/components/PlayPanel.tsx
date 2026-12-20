import { LabelBadge } from '@/features/game-review'
import { coachActions, coachHead, coachText, coachPanel } from '@/shared/lib/ui'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { MoveLabel, Opening } from '@/shared/types/chess'

type Props = {
  opening: Opening | null
  goal?: string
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

export function PlayPanel({ opening, goal, message, last, busy, canHint, canUndo, onHint, onUndo, onSurrender }: Props) {
  return (
    <div className={coachPanel}>
      <div className={coachHead}>
        {opening && <OpeningBadge opening={opening} />}
        <span className="font-mono">{busy ? 'Lawan berpikir…' : 'Giliranmu'}</span>
        {last && <LabelBadge label={last.label} />}
      </div>
      {goal && <p className="font-extrabold">Sasaran: {goal}</p>}
      <p className={coachText} aria-live="polite" aria-busy={busy}>{message}</p>
      <div className={coachActions}>
        <Button variant="outline" onClick={onHint} disabled={!canHint}>Petunjuk</Button>
        <Button variant="outline" onClick={onUndo} disabled={!canUndo}>Ulangi langkah</Button>
        <Button variant="secondary" onClick={onSurrender}>Menyerah</Button>
      </div>
    </div>
  )
}
