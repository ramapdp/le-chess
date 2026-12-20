import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { panel, statsPanel } from '@/shared/lib/ui'
import { browserStorage } from '@/features/game-review'
import { pickNear, type PuzzleDb } from '../lib/lichess'
import type { Puzzle } from '../lib/puzzles'
import { Solver } from './Solver'
import { tr } from '@/shared/i18n'

const SECONDS = 180
const LIVES = 3
const BEST_KEY = 'le-chess:puzzle-rush-best:v1'
const readBest = () => { try { return Number(browserStorage()?.getItem(BEST_KEY)) || 0 } catch { return 0 } }

/** Rush: 3 menit, 3 nyawa, puzzle makin sulit (mulai 600, naik 100 tiap puzzle benar). Skor = jumlah benar. */
export function Rush({ db }: { db: PuzzleDb }) {
  const [phase, setPhase] = useState<'idle' | 'run' | 'over'>('idle')
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(LIVES)
  const [left, setLeft] = useState(SECONDS)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [best, setBest] = useState(0)
  const seen = useRef(new Set<string>())
  const solved = useRef(0)

  useEffect(() => setBest(readBest()), [])

  const draw = useCallback(() => {
    const p = pickNear(db, 600 + solved.current * 100, seen.current)
    if (p) seen.current.add(p.id)
    setPuzzle(p)
  }, [db])

  const finish = useCallback(() => {
    setPhase('over')
    const prev = readBest()
    if (solved.current > prev) {
      try { browserStorage()?.setItem(BEST_KEY, String(solved.current)) } catch { /* kuota penuh */ }
      setBest(solved.current)
    }
  }, [])

  useEffect(() => {
    if (phase !== 'run') return
    const end = Date.now() + left * 1000
    const id = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setLeft(s)
      if (s === 0) finish()
    }, 250)
    return () => clearInterval(id)
    // `left` sengaja tidak jadi dependensi: batas waktu dihitung sekali per awal sesi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, finish])

  const start = () => {
    seen.current.clear(); solved.current = 0
    setScore(0); setLives(LIVES); setLeft(SECONDS); setPhase('run'); draw()
  }
  const onScore = (clean: boolean) => {
    if (clean) { solved.current++; setScore(solved.current); return }
    setLives((l) => { if (l <= 1) finish(); return l - 1 })
  }

  if (phase !== 'run') {
    return (
      <div className={panel}>
        {phase === 'over' && <p className="text-2xl">{tr('Skor:')} <strong>{score}</strong></p>}
        <p>{tr('3 menit, 3 nyawa. Puzzle makin sulit tiap kamu benar; salah satu langkah = kehilangan nyawa. Rekor:')} <strong>{best}</strong></p>
        <div><Button onClick={start}>{phase === 'over' ? tr('Main lagi') : tr('Mulai')}</Button></div>
      </div>
    )
  }
  const top = (
    <div className={statsPanel} aria-label="Rush">
      <div><span>{tr('Waktu')}</span><strong>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</strong></div>
      <div><span>{tr('Nyawa')}</span><strong>{'♥'.repeat(Math.max(lives, 0))}</strong></div>
      <div><span>{tr('Skor')}</span><strong>{score}</strong></div>
    </div>
  )
  return puzzle
    ? <Solver key={puzzle.id} puzzle={puzzle} auto top={top} onScore={onScore} onNext={draw} />
    : <div className={panel}><p><strong>{tr('Puzzle habis.')}</strong></p><div><Button onClick={finish}>{tr('Selesai')}</Button></div></div>
}
