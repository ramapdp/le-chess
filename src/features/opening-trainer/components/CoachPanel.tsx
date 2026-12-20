import { OpeningBadge } from '@/features/openings'
import { coachActions, coachHead, coachText, coachPanel } from '@/shared/lib/ui'
import { Button } from '@/shared/components/ui/button'
import type { Opening } from '@/shared/types/chess'
import { KnightLoader } from '@/shared/components/KnightLoader'
import { tr } from '@/shared/i18n'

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
    <div className={coachPanel}>
      <div className={coachHead}>
        {opening && <OpeningBadge opening={opening} />}
        <span className="font-mono">{tr('Langkah ke-{step} dari {total}', { step, total })}</span>
      </div>
      {judging && <KnightLoader />}
      <p className={coachText} aria-live="polite" aria-busy={judging}>{message}</p>
      <div className={coachActions}>
        <Button variant="outline" onClick={onHint} disabled={!canAct}>{tr('Petunjuk')}</Button>
        <Button variant="outline" onClick={onReveal} disabled={!canAct}>{tr('Tampilkan langkah')}</Button>
        <Button variant="secondary" onClick={onRestart}>{tr('Mulai ulang')}</Button>
      </div>
    </div>
  )
}
