import { useMemo } from 'react'
import { coachActions, coachHead, coachText, coachPanel, dataTable } from '@/shared/lib/ui'
import { Link, useNavigate } from '@tanstack/react-router'
import { LabelBadge, LABEL_META, PENDING_PGN_KEY } from '@/features/game-review'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Color, MoveLabel, Opening } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { pgnOf, tally, type GameEnd } from '../lib/play'
import { tr } from '@/shared/i18n'

type Props = {
  end: GameEnd; moves: string[]; userColor: Color; labels: MoveLabel[]; opening: Opening | null; onAgain: () => void
  startFen?: string
  exit?: { to: '/coaching/opening' | '/coaching/middle' | '/coaching/endgame'; label: string }
}

export function PlaySummary({ end, moves, userColor, labels, opening, onAgain, startFen, exit = { to: '/coaching/opening', label: tr('Pilih bukaan lain') } }: Props) {
  const navigate = useNavigate()
  const pgn = useMemo(() => pgnOf(moves, end, userColor, startFen), [moves, end, userColor, startFen])
  const counts = useMemo(() => tally(labels), [labels])
  const shown = (Object.keys(counts) as MoveLabel[]).filter((l) => counts[l] > 0)

  function openReview() {
    try { sessionStorage.setItem(PENDING_PGN_KEY, pgn) } catch { /* penyimpanan ditolak: PGN tetap ada di kotak di atas */ }
    navigate({ to: '/review' })
  }

  return (
    <div className={coachPanel}>
      <div className={coachHead}>{opening && <OpeningBadge opening={opening} />}</div>
      <p className={coachText} aria-live="polite">{coachMessage({ kind: 'ended', end })}</p>
      {shown.length > 0 && (
        <table className={`${dataTable} w-full`} aria-label={tr('Label langkah')}>
          <tbody>
            {shown.map((l) => (
              <tr key={l}>
                <th scope="row"><LabelBadge label={l} /> {tr(LABEL_META[l].name)}</th>
                <td className="font-mono">{counts[l]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <textarea className="min-h-24 w-full resize-y rounded-sm border-2 border-line p-2 font-mono text-ink" readOnly value={pgn} aria-label={tr('PGN game')} />
      <div className={coachActions}>
        <Button onClick={openReview}>{tr('Buka di Review')}</Button>
        <Button variant="outline" onClick={onAgain}>{tr('Main lagi')}</Button>
        <Button variant="outline" asChild><Link to={exit.to}>{exit.label}</Link></Button>
      </div>
    </div>
  )
}
