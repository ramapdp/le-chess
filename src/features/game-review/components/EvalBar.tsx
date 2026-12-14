import type { MoveEval } from '@/shared/types/chess'
import { winPct } from '../lib/classify'

/** Bar evaluasi di kiri papan: bagian putih = peluang menang Putih. Ikut terbalik bersama papan. */
export function EvalBar({ value, flipped }: { value: MoveEval | undefined; flipped: boolean }) {
  const pct = value ? winPct(value) : 50
  const whiteAhead = pct >= 50
  const label = !value ? '' : 'mate' in value ? `M${Math.abs(value.mate)}` : (Math.abs(value.cp) / 100).toFixed(1)
  const atBottom = whiteAhead !== flipped // ujung sisi yang unggul
  return (
    <div className="eval-bar" data-flipped={flipped} role="img" aria-label={value ? `Evaluasi ${whiteAhead ? 'Putih' : 'Hitam'} unggul ${label}` : 'Evaluasi belum tersedia'}>
      <div className="eval-bar-white" style={{ height: `${pct}%` }} />
      <span className="eval-bar-label mono" style={{ [atBottom ? 'bottom' : 'top']: 2, color: whiteAhead ? '#262421' : '#fff' }}>{label}</span>
    </div>
  )
}
