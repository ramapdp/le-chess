import { OpeningBadge } from '@/features/openings'
import type { AnalyzedMove, Opening } from '@/shared/types/chess'
import { keyMoments, LABEL_META, LABEL_ORDER, labelCounts } from '../lib/labelMeta'
import { LabelBadge } from './LabelBadge'
import { card, dataTable, momentList, moveBtn } from '@/shared/lib/ui'
import { displayName, tr } from '@/shared/i18n'

type Props = {
  white: string
  black: string
  moves: AnalyzedMove[]
  accuracy: { white: number | null; black: number | null }
  opening: Opening | null
  leftTheoryPly: number | null
  onSelect: (ply: number) => void
}

const fmt = (a: number | null) => (a === null ? '–' : a.toFixed(1))
const notation = (ply: number, san: string) => `${Math.ceil(ply / 2)}${ply % 2 === 1 ? '.' : '...'} ${san}`

export function Summary({ white, black, moves, accuracy, opening, leftTheoryPly, onSelect }: Props) {
  const counts = labelCounts(moves)
  const moments = keyMoments(moves)
  return (
    <div className="grid gap-[.9rem]">
      <h3>{tr('Bukaan')}</h3>
      <p>
        <OpeningBadge opening={opening} />
      </p>
      {leftTheoryPly !== null && (
        <>
          <p>{tr('Keluar teori di:')}</p>
          <ul className={momentList}>
            <li>
              <button type="button" className={moveBtn} onClick={() => onSelect(leftTheoryPly)}>
                <span className="font-mono">{notation(leftTheoryPly, moves[leftTheoryPly - 1].san)}</span>
              </button>
            </li>
          </ul>
        </>
      )}
      <h3>{tr('Ringkasan')}</h3>
      <div className={card}>
        <table className={`${dataTable} -m-0.5 w-[calc(100%+4px)]`} aria-label={tr('Ringkasan label dan akurasi per pemain')}>
          <thead>
            <tr><th scope="col">{tr('Label')}</th><th scope="col">{displayName(white)}</th><th scope="col">{displayName(black)}</th></tr>
          </thead>
          <tbody>
            <tr><th scope="row">{tr('Akurasi')}</th><td className="font-mono">{fmt(accuracy.white)}</td><td className="font-mono">{fmt(accuracy.black)}</td></tr>
            {LABEL_ORDER.map((l) => (
              <tr key={l}>
                <th scope="row"><LabelBadge label={l} /> {tr(LABEL_META[l].name)}</th>
                <td className="font-mono">{counts.white[l]}</td>
                <td className="font-mono">{counts.black[l]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>{tr('Momen kunci')}</h3>
      {moments.length === 0 ? (
        <p>{tr('Tidak ada kesalahan besar.')}</p>
      ) : (
        <ul className={momentList}>
          {moments.map((m) => (
            <li key={m.ply}>
              <button type="button" className={moveBtn} onClick={() => onSelect(m.ply)}>
                <span className="font-mono">{notation(m.ply, m.san)}</span>
                <LabelBadge label={m.label} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
