import { statsPanel } from '@/shared/lib/ui'
import type { Stats } from '../lib/puzzles'
import { tr } from '@/shared/i18n'

export function StatsPanel({ stats }: { stats: Stats }) {
  return (
    <div className={statsPanel} aria-label={tr('Statistik')}>
      <div><span>{tr('Rating')}</span><strong>{stats.rating}</strong></div>
      <div><span>{tr('Streak')}</span><strong>{stats.streak}</strong></div>
      <div><span>{tr('Benar')}</span><strong>{stats.solved}</strong></div>
    </div>
  )
}
