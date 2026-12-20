import { LabelBadge } from '@/features/game-review'
import { coachActions, coachHead, coachText, coachPanel } from '@/shared/lib/ui'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { MoveLabel, Opening } from '@/shared/types/chess'
import { KnightLoader } from '@/shared/components/KnightLoader'
import { tr } from '@/shared/i18n'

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
        {busy && <KnightLoader />}
        <span className="font-mono">{busy ? tr('Lawan berpikir…') : tr('Giliranmu')}</span>
        {last && <LabelBadge label={last.label} />}
      </div>
      {goal && <p className="font-extrabold">{tr('Sasaran: {goal}', { goal })}</p>}
      <p className={coachText} aria-live="polite" aria-busy={busy}>{message}</p>
      <div className={coachActions}>
        <Button variant="outline" onClick={onHint} disabled={!canHint}>{tr('Petunjuk')}</Button>
        <Button variant="outline" onClick={onUndo} disabled={!canUndo}>{tr('Ulangi langkah')}</Button>
        <Button variant="secondary" onClick={onSurrender}>{tr('Menyerah')}</Button>
      </div>
    </div>
  )
}
