import { statsPanel } from '@/shared/lib/ui'
import type { Stats } from '../lib/puzzles'

export function StatsPanel({ stats }: { stats: Stats }) {
  return (
    <div className={statsPanel} aria-label="Statistik">
      <div><span>Rating</span><strong>{stats.rating}</strong></div>
      <div><span>Streak</span><strong>{stats.streak}</strong></div>
      <div><span>Benar</span><strong>{stats.solved}</strong></div>
    </div>
  )
}
