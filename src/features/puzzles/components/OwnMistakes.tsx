import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'
import { applyResult, loadStats, puzzlesFrom, saveStats, START_STATS, type Puzzle } from '../lib/puzzles'
import { Solver } from './Solver'
import { StatsPanel } from './StatsPanel'

/** Puzzle dari langkah salah di game yang sudah kamu review. */
export function OwnMistakes() {
  const [puzzles, setPuzzles] = useState<Puzzle[] | null>(null)
  const [stats, setStats] = useState(START_STATS)
  const [i, setI] = useState(0)
  useEffect(() => {
    const kv = browserStorage()
    setPuzzles(kv ? puzzlesFrom(listGames(kv)) : [])
    if (kv) setStats(loadStats(kv, 'game'))
  }, [])

  if (puzzles === null) return null
  const p = puzzles[i]
  if (!p) {
    return (
      <div className="panel">
        <p><strong>{puzzles.length ? 'Semua puzzle selesai.' : 'Belum ada puzzle.'}</strong> Puzzle dibuat dari langkah salah di game yang sudah kamu review.</p>
        <div className="row">
          <Button asChild><Link to="/review">Review game</Link></Button>
          {puzzles.length > 0 && <Button variant="outline" onClick={() => setI(0)}>Ulangi dari awal</Button>}
        </div>
      </div>
    )
  }
  const onScore = (clean: boolean) => {
    const s = applyResult(stats, p.rating, clean)
    setStats(s)
    const kv = browserStorage()
    if (kv) saveStats(kv, 'game', s)
  }
  return (
    <Solver
      key={p.id}
      puzzle={p}
      top={<><StatsPanel stats={stats} /><p>Puzzle {i + 1} dari {puzzles.length}</p></>}
      onScore={onScore}
      onNext={() => setI(i + 1)}
      nextLabel={i + 1 < puzzles.length ? 'Puzzle berikutnya' : 'Selesai'}
    />
  )
}
