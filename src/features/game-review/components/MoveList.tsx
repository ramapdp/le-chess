import { useEffect, useRef } from 'react'
import type { AnalyzedMove } from '@/shared/types/chess'
import { LabelBadge } from './LabelBadge'

type Props = { moves: AnalyzedMove[]; ply: number; onSelect: (ply: number) => void }

export function MoveList({ moves, ply, onSelect }: Props) {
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
    <ol ref={list} className="move-list">
      {rows.map((row, r) => (
        <li key={r}>
          <span className="move-num">{r + 1}.</span>
          {row.map((m) => (
            <button
              key={m.ply}
              type="button"
              className="move-btn"
              aria-current={m.ply === ply ? 'true' : undefined}
              onClick={() => onSelect(m.ply)}
            >
              <span className="mono">{m.san}</span>
              <LabelBadge label={m.label} />
            </button>
          ))}
        </li>
      ))}
    </ol>
  )
}
