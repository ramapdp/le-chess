import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Opening } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { LEVEL_NAMES, LEVEL_ORDER, type Level } from '../lib/play'
import { sanAt, summary, userStepPly, type TrainerState } from '../lib/trainer'

type Props = {
  state: TrainerState
  opening: Opening | null
  canContinue: boolean
  onPlay: (level: Level) => void
  onRestart: () => void
}

const notation = (ply0: number, san: string) => `${Math.floor(ply0 / 2) + 1}${ply0 % 2 === 0 ? '.' : '...'} ${san}`

export function TrainingSummary({ state, opening, canContinue, onPlay, onRestart }: Props) {
  const [level, setLevel] = useState<Level>('sedang')
  const sum = summary(state)
  return (
    <div className="card coach-panel">
      <div className="coach-head">
        <OpeningBadge opening={opening} />
      </div>
      <p className="coach-message" aria-live="polite">
        {coachMessage({ kind: 'finished', bersih: sum.bersih, total: sum.total, opening: opening?.name ?? null })}
      </p>
      <table aria-label="Hasil latihan">
        <tbody>
          <tr><th scope="row">Bersih</th><td className="mono">{sum.bersih}</td></tr>
          <tr><th scope="row">Dengan petunjuk</th><td className="mono">{sum.petunjuk}</td></tr>
          <tr><th scope="row">Salah</th><td className="mono">{sum.salah}</td></tr>
        </tbody>
      </table>
      {sum.wrongSteps.length > 0 && (
        <>
          <p className="coach-sub">Langkah yang salah:</p>
          <ul className="moments">
            {sum.wrongSteps.map((i) => {
              const ply = userStepPly(state, i)
              return (
                <li key={i}>
                  <span className="mono opening-badge">{notation(ply, sanAt(state.line, ply))}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {canContinue && (
        <fieldset className="level-picker">
          <legend>Level lawan</legend>
          {LEVEL_ORDER.map((l) => (
            <label key={l}>
              <input type="radio" name="level" value={l} checked={level === l} onChange={() => setLevel(l)} />
              {LEVEL_NAMES[l]}
            </label>
          ))}
        </fieldset>
      )}
      <div className="coach-actions">
        {canContinue && <Button onClick={() => onPlay(level)}>Lanjut bermain</Button>}
        <Button variant={canContinue ? 'outline' : 'default'} onClick={onRestart}>Latih lagi</Button>
        <Button variant="outline" asChild><Link to="/latihan">Pilih bukaan lain</Link></Button>
      </div>
    </div>
  )
}
