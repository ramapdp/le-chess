import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Opening } from '@/shared/types/chess'

type Props = {
  opening: Opening | null
  /** Langkah pengguna saat ini (1-based) dan jumlah seluruhnya. */
  step: number
  total: number
  message: string
  judging: boolean
  canAct: boolean
  onHint: () => void
  onReveal: () => void
  onRestart: () => void
}

export function CoachPanel({ opening, step, total, message, judging, canAct, onHint, onReveal, onRestart }: Props) {
  return (
    <div className="card coach-panel">
      <div className="coach-head">
        {opening && <OpeningBadge opening={opening} />}
        <span className="mono">Langkah ke-{step} dari {total}</span>
      </div>
      <p className="coach-message" aria-live="polite" aria-busy={judging}>{message}</p>
      <div className="coach-actions">
        <Button variant="outline" onClick={onHint} disabled={!canAct}>Petunjuk</Button>
        <Button variant="outline" onClick={onReveal} disabled={!canAct}>Tampilkan langkah</Button>
        <Button variant="secondary" onClick={onRestart}>Mulai ulang</Button>
      </div>
    </div>
  )
}
