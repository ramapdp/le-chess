import { cn } from '@/shared/lib/utils'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { chips, panel } from '@/shared/lib/ui'
import { browserStorage } from '@/features/game-review'
import { pickNear, THEME_LABELS, type PuzzleDb } from '../lib/lichess'
import { applyResult, loadStats, saveStats, START_STATS, type Puzzle } from '../lib/puzzles'
import { Solver } from './Solver'
import { StatsPanel } from './StatsPanel'
import { tr } from '@/shared/i18n'

/** Puzzle Lichess berating: tingkat kesulitan mengikuti ratingmu, opsional dibatasi satu tema. */
export function Rated({ db }: { db: PuzzleDb }) {
  const [stats, setStats] = useState(START_STATS)
  const [theme, setTheme] = useState<string>()
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const seen = useRef(new Set<string>())
  const statsRef = useRef(stats)
  statsRef.current = stats

  const next = useCallback((t: string | undefined) => {
    const p = pickNear(db, statsRef.current.rating, seen.current, t)
    if (p) seen.current.add(p.id)
    setPuzzle(p)
  }, [db])

  useEffect(() => {
    const kv = browserStorage()
    if (kv) setStats(loadStats(kv, 'lichess'))
  }, [])
  useEffect(() => next(theme), [next, theme])

  const onScore = (clean: boolean) => {
    if (!puzzle) return
    const s = applyResult(stats, puzzle.rating, clean)
    setStats(s)
    const kv = browserStorage()
    if (kv) saveStats(kv, 'lichess', s)
  }

  return (
    <>
      {/* p+-m: area gulir memotong apa pun di luar kotaknya, jadi lip tombol dan cincin fokus diberi ruang. */}
      <div className={cn(chips, '-m-[5px] flex-nowrap overflow-x-auto p-[5px] [&>button]:shrink-0')} role="group" aria-label={tr('Tema')}>
        {[undefined, ...db.themes].map((t) => (
          <Button key={t ?? 'all'} size="sm" variant={t === theme ? 'selected' : 'outline'} aria-pressed={t === theme} onClick={() => { seen.current.clear(); setTheme(t) }}>
            {t ? (THEME_LABELS[t] ? tr(THEME_LABELS[t]) : t) : tr('Semua')}
          </Button>
        ))}
      </div>
      {puzzle ? (
        <Solver key={puzzle.id} puzzle={puzzle} top={<StatsPanel stats={stats} />} onScore={onScore} onNext={() => next(theme)} />
      ) : (
        <div className={panel}>
          <p><strong>{tr('Puzzle tema ini sudah habis.')}</strong></p>
          <div><Button onClick={() => { seen.current.clear(); next(theme) }}>{tr('Ulangi')}</Button></div>
        </div>
      )}
    </>
  )
}
