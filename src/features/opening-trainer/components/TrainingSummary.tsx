import { useState } from 'react'
import { badge, coachActions, coachHead, coachText, coachPanel, dataTable, momentList } from '@/shared/lib/ui'
import { Link } from '@tanstack/react-router'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Opening } from '@/shared/types/chess'
import type { Color } from '@/shared/types/chess'
import type { EcoLine } from '../lib/lines'
import { coachMessage } from '../lib/coach'
import { LEVEL_NAMES, LEVEL_ORDER, type Level } from '../lib/play'
import { sanAt, summary, userStepPly, type TrainerState } from '../lib/trainer'
import { tr } from '@/shared/i18n'

type Props = {
  state: TrainerState
  opening: Opening | null
  canContinue: boolean
  /** Jalur yang melanjutkan latihan ini lebih dalam. */
  longer: EcoLine[]
  color: Color
  onPlay: (level: Level) => void
  onRestart: () => void
}

const notation = (ply0: number, san: string) => `${Math.floor(ply0 / 2) + 1}${ply0 % 2 === 0 ? '.' : '...'} ${san}`

export function TrainingSummary({ state, opening, canContinue, longer, color, onPlay, onRestart }: Props) {
  const [level, setLevel] = useState<Level>('sedang')
  const sum = summary(state)
  return (
    <div className={coachPanel}>
      <div className={coachHead}>
        <OpeningBadge opening={opening} />
      </div>
      <p className={coachText} aria-live="polite">
        {coachMessage({ kind: 'finished', bersih: sum.bersih, total: sum.total, opening: opening?.name ?? null })}
      </p>
      <table className={`${dataTable} w-full`} aria-label={tr('Hasil latihan')}>
        <tbody>
          <tr><th scope="row">{tr('Bersih')}</th><td className="font-mono">{sum.bersih}</td></tr>
          <tr><th scope="row">{tr('Dengan petunjuk')}</th><td className="font-mono">{sum.petunjuk}</td></tr>
          <tr><th scope="row">{tr('Salah')}</th><td className="font-mono">{sum.salah}</td></tr>
        </tbody>
      </table>
      {sum.wrongSteps.length > 0 && (
        <>
          <p className="font-bold">{tr('Langkah yang salah:')}</p>
          <ul className={momentList}>
            {sum.wrongSteps.map((i) => {
              const ply = userStepPly(state, i)
              return (
                <li key={i}>
                  <span className={`${badge} font-mono`}>{notation(ply, sanAt(state.line, ply))}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {longer.length > 0 && (
        <div className="grid gap-2">
          <p className="font-bold">{tr('Perpanjang jalur:')}</p>
          <ul className="grid gap-2">
            {longer.map((l) => (
              <li key={l.id}>
                <Button variant="outline" className="h-auto min-h-10 w-full justify-start py-2 text-left whitespace-normal" asChild>
                  <Link to="/coaching/opening" search={{ line: l.id, color }}>{l.name} <span className="font-mono">({l.plies} ply)</span></Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {canContinue && (
        <fieldset className="m-0 flex flex-wrap gap-x-4 rounded-sm border-2 border-line px-3 py-1 text-ink">
          <legend className="px-1 font-bold">{tr('Level lawan')}</legend>
          {LEVEL_ORDER.map((l) => (
            <label key={l} className="inline-flex min-h-11 cursor-pointer items-center gap-[.4rem] font-bold">
              <input type="radio" name="level" value={l} checked={level === l} onChange={() => setLevel(l)} />
              {tr(LEVEL_NAMES[l])}
            </label>
          ))}
        </fieldset>
      )}
      <div className={coachActions}>
        {canContinue && <Button onClick={() => onPlay(level)}>{tr('Lanjut bermain')}</Button>}
        <Button variant={canContinue ? 'outline' : 'default'} onClick={onRestart}>{tr('Latih lagi')}</Button>
        <Button variant="outline" asChild><Link to="/coaching/opening">{tr('Pilih bukaan lain')}</Link></Button>
      </div>
    </div>
  )
}
