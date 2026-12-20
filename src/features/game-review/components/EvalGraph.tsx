import type { MouseEvent } from 'react'
import type { PositionEval } from '@/shared/types/chess'
import { winPct } from '../lib/classify'
import { surface } from '@/shared/lib/ui'
import { tr } from '@/shared/i18n'

type Props = { evals: PositionEval[]; ply: number; onSelect: (ply: number) => void }

/** Grafik peluang menang putih (area putih = keunggulan putih). Klik untuk melompat ke ply. */
export function EvalGraph({ evals, ply, onSelect }: Props) {
  const n = evals.length - 1
  const pts = evals.map((e, i) => `${i},${100 - winPct(e.lines[0].eval)}`).join(' ')
  const onClick = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onSelect(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n))))
  }
  return (
    <svg
      viewBox={`0 0 ${n} 100`}
      preserveAspectRatio="none"
      role="img"
      aria-label={tr('Grafik evaluasi game')}
      className={`${surface} block h-24 w-full cursor-pointer overflow-hidden`}
      onClick={onClick}
    >
      <rect x={0} y={0} width={n} height={100} fill="var(--color-ink)" />
      <polygon points={`0,100 ${pts} ${n},100`} fill="var(--color-paper)" />
      <line x1={0} x2={n} y1={50} y2={50} stroke="var(--color-accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <line x1={ply} x2={ply} y1={0} y2={100} stroke="var(--color-alert)" strokeWidth={4} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
