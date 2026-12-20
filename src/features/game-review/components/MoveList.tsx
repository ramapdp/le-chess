import { useEffect, useRef } from 'react'
import type { AnalyzedMove, MoveLabel } from '@/shared/types/chess'
import { LabelBadge } from './LabelBadge'
import { cn } from '@/shared/lib/utils'
import { moveBtn, surface } from '@/shared/lib/ui'
import { tr } from '@/shared/i18n'

type Props = { moves: AnalyzedMove[]; ply: number; onSelect: (ply: number) => void; className?: string; variation?: { base: number; moves: { san: string; label?: MoveLabel }[]; vply: number; onSelect: (vply: number) => void } }

export function MoveList({ moves, ply, onSelect, className = 'max-h-88', variation }: Props) {
  const list = useRef<HTMLOListElement>(null)

  // Gulir hanya daftar (bukan halaman) agar langkah aktif selalu terlihat.
  useEffect(() => {
    const box = list.current
    const active = box?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!box || !active) return
    const b = box.getBoundingClientRect()
    const a = active.getBoundingClientRect()
    if (a.top < b.top) box.scrollTop -= b.top - a.top
    else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom
  }, [ply])

  const rows: AnalyzedMove[][] = []
  for (let i = 0; i < moves.length; i += 2) rows.push(moves.slice(i, i + 2))
  return (
    <ol ref={list} className={cn(surface, 'grid content-start gap-2 overflow-auto bg-white p-[.6rem]', className)}>
      {rows.map((row, r) => (
        <li key={r} className="grid grid-cols-[3.5ch_1fr_1fr] items-center gap-2">
          <span className="font-mono font-bold">{r + 1}.</span>
          {row.map((m) => (
            <button
              key={m.ply}
              type="button"
              className={moveBtn}
              aria-current={m.ply === ply ? 'true' : undefined}
              onClick={() => onSelect(m.ply)}
            >
              <span className="font-mono">{m.san}</span>
              <LabelBadge label={m.label} />
            </button>
          ))}
          {variation && r === Math.floor(variation.base / 2) && (
            <ol className="col-span-2 col-start-2 flex flex-wrap items-center gap-1 border-l-2 border-line pl-2 font-mono" aria-label={tr('Variasi')}>
              {variation.moves.map((m, i) => {
                const n = variation.base + i
                return (
                  <li key={i}>
                    <button type="button" className={`${moveBtn} min-h-9 px-2 text-sm`} aria-current={i + 1 === variation.vply ? 'true' : undefined} onClick={() => variation.onSelect(i + 1)}>
                      {n % 2 === 0 ? `${n / 2 + 1}. ` : i === 0 ? `${(n - 1) / 2 + 1}… ` : ''}{m.san}
                      {m.label && <LabelBadge label={m.label} />}
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </li>
      ))}
    </ol>
  )
}
