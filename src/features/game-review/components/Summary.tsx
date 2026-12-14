import type { AnalyzedMove } from '@/shared/types/chess'
import { keyMoments, LABEL_META, LABEL_ORDER, labelCounts } from '../lib/labelMeta'
import { LabelBadge } from './LabelBadge'

type Props = {
  moves: AnalyzedMove[]
  accuracy: { white: number | null; black: number | null }
  onSelect: (ply: number) => void
}

const fmt = (a: number | null) => (a === null ? '–' : a.toFixed(1))

export function Summary({ moves, accuracy, onSelect }: Props) {
  const counts = labelCounts(moves)
  const moments = keyMoments(moves)
  return (
    <div className="summary">
      <h3>Ringkasan</h3>
      <div className="card">
        <table aria-label="Ringkasan label dan akurasi per pemain">
          <thead>
            <tr><th scope="col">Label</th><th scope="col">Putih</th><th scope="col">Hitam</th></tr>
          </thead>
          <tbody>
            <tr><th scope="row">Akurasi</th><td className="mono">{fmt(accuracy.white)}</td><td className="mono">{fmt(accuracy.black)}</td></tr>
            {LABEL_ORDER.map((l) => (
              <tr key={l}>
                <th scope="row"><LabelBadge label={l} /> {LABEL_META[l].name}</th>
                <td className="mono">{counts.white[l]}</td>
                <td className="mono">{counts.black[l]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Momen kunci</h3>
      {moments.length === 0 ? (
        <p>Tidak ada kesalahan besar.</p>
      ) : (
        <ul className="moments">
          {moments.map((m) => (
            <li key={m.ply}>
              <button type="button" className="move-btn" onClick={() => onSelect(m.ply)}>
                <span className="mono">{Math.ceil(m.ply / 2)}{m.ply % 2 === 1 ? '.' : '...'} {m.san}</span>
                <LabelBadge label={m.label} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
