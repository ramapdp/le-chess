import type { MoveEval } from '@/shared/types/chess'
import { winPct } from '../lib/classify'
import { tr } from '@/shared/i18n'

/** Bar evaluasi di kiri papan: bagian putih = peluang menang Putih. Ikut terbalik bersama papan. */
export function EvalBar({ value, flipped }: { value: MoveEval | undefined; flipped: boolean }) {
  const pct = value ? winPct(value) : 50
  const whiteAhead = pct >= 50
  const label = !value ? '' : 'mate' in value ? `M${Math.abs(value.mate)}` : (Math.abs(value.cp) / 100).toFixed(1)
  const atBottom = whiteAhead !== flipped // ujung sisi yang unggul
  return (
    <div className={`relative flex w-5 flex-none overflow-hidden bg-[#403d39] desk:w-6 desk:rounded-[4px] ${flipped ? 'flex-col' : 'flex-col-reverse'}`} role="img" aria-label={value ? tr('Evaluasi {side} unggul {score}', { side: whiteAhead ? tr('Putih') : tr('Hitam'), score: label }) : tr('Evaluasi belum tersedia')}>
      <div className="h-(--p) w-full bg-white transition-[height] duration-300 ease-out" style={{ '--p': `${pct}%` } as React.CSSProperties} />
      <span className="absolute inset-x-0 text-center font-mono text-[.6rem] font-bold desk:text-[.65rem]" style={{ [atBottom ? 'bottom' : 'top']: 2, color: whiteAhead ? '#262421' : '#fff' }}>{label}</span>
    </div>
  )
}
