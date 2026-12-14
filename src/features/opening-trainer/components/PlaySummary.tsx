import { useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { LabelBadge, LABEL_META, PENDING_PGN_KEY } from '@/features/game-review'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Color, MoveLabel, Opening } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { pgnOf, tally, type GameEnd } from '../lib/play'

type Props = { end: GameEnd; moves: string[]; userColor: Color; labels: MoveLabel[]; opening: Opening | null; onAgain: () => void }

export function PlaySummary({ end, moves, userColor, labels, opening, onAgain }: Props) {
  const navigate = useNavigate()
  const pgn = useMemo(() => pgnOf(moves, end, userColor), [moves, end, userColor])
  const counts = useMemo(() => tally(labels), [labels])
  const shown = (Object.keys(counts) as MoveLabel[]).filter((l) => counts[l] > 0)

  function openReview() {
    try { sessionStorage.setItem(PENDING_PGN_KEY, pgn) } catch { /* penyimpanan ditolak: PGN tetap ada di kotak di atas */ }
    navigate({ to: '/review' })
  }

  return (
    <div className="card coach-panel">
      <div className="coach-head">{opening && <OpeningBadge opening={opening} />}</div>
      <p className="coach-message" aria-live="polite">{coachMessage({ kind: 'ended', end })}</p>
      {shown.length > 0 && (
        <table aria-label="Label langkah">
          <tbody>
            {shown.map((l) => (
              <tr key={l}>
                <th scope="row"><LabelBadge label={l} /> {LABEL_META[l].name}</th>
                <td className="mono">{counts[l]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <textarea className="pgn-box" readOnly value={pgn} aria-label="PGN game" />
      <div className="coach-actions">
        <Button onClick={openReview}>Buka di Review</Button>
        <Button variant="outline" onClick={onAgain}>Main lagi</Button>
        <Button variant="outline" asChild><Link to="/latihan">Pilih bukaan lain</Link></Button>
      </div>
    </div>
  )
}
