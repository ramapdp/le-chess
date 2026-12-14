import { Chess, type Square } from 'chess.js'
import type { AnalyzedMove, MoveLabel, PositionEval } from '@/shared/types/chess'
import { formatEval } from './labelMeta'
import { materialBalance } from './sacrifice'

const BAD: MoveLabel[] = ['inaccuracy', 'mistake', 'miss', 'blunder']
const NAME: Record<string, string> = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'ratu' }
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

const OPENING: Partial<Record<MoveLabel, string>> = {
  book: 'Langkah teori pembukaan.',
  brilliant: 'Brilliant: pengorbanan material yang tetap membuat posisimu unggul.',
  great: 'Great: langkah terbaik, dan alternatifnya jauh lebih buruk.',
  best: 'Langkah terbaik menurut engine.',
  excellent: 'Hampir setara langkah terbaik.',
  good: 'Langkah wajar, ada yang sedikit lebih kuat.',
  inaccuracy: 'Kurang akurat: peluangmu turun sedikit.',
  mistake: 'Kesalahan: peluangmu turun cukup banyak.',
  miss: 'Miss: peluang menang yang ada tidak dimanfaatkan.',
  blunder: 'Blunder: peluangmu turun drastis.',
}

function play(chess: Chess, uci: string) {
  return chess.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] })
}

/**
 * Kalimat penjelasan satu langkah dari data engine yang sudah ada (tanpa LLM).
 * `before` = evaluasi posisi sebelum langkah, `after` = sesudahnya; `fenBefore` = posisi sebelum langkah.
 * ponytail: "menggantung" hanya melihat 2 ply pertama garis utama; add bila perlu deteksi taktik lain (garpu, tusukan).
 */
export function explainMove(move: AnalyzedMove, fenBefore: string, before: PositionEval, after: PositionEval): string {
  const out = [OPENING[move.label] ?? '']
  if (move.label === 'book') return out[0]
  const color = move.ply % 2 === 1 ? 'w' : 'b'
  const sign = color === 'w' ? 1 : -1
  const b = before.lines[0].eval
  const a = after.lines[0].eval
  const mateBefore = 'mate' in b ? b.mate * sign : 0
  const mateAfter = 'mate' in a ? a.mate * sign : 0
  const bad = BAD.includes(move.label)

  if (mateBefore > 0 && mateAfter <= 0) out.push(`Melewatkan mat dalam ${mateBefore}.`)
  else if (mateAfter < 0) out.push(`Memberi lawan mat dalam ${-mateAfter}.`)
  else if (mateAfter > 0) out.push(`Mengarah ke mat dalam ${mateAfter}.`)

  if (bad) {
    try {
      const reply = after.lines[0].pv.slice(0, 2)
      const c = new Chess(after.fen)
      const first = reply.length ? play(c, reply[0]) : null
      if (first?.captured && reply[1]) play(c, reply[1])
      const drop = materialBalance(fenBefore, color) - materialBalance(c.fen(), color)
      if (first?.captured && drop >= 2) out.push(`Meninggalkan ${NAME[first.captured]} di ${first.to} tanpa perlindungan memadai: lawan menangkapnya dengan ${first.san}.`)

      const best = play(new Chess(fenBefore), move.best)
      if (move.uci !== move.best && best.captured && VALUE[best.captured] >= 3) {
        out.push(`Melewatkan tangkapan ${NAME[best.captured]} dengan ${best.san}.`)
      } else if (move.uci !== move.best) {
        out.push(`Lebih baik: ${best.san}.`)
      }
    } catch { /* garis atau FEN tidak valid: lewati fakta taktis */ }
    out.push(`Evaluasi ${formatEval(b)} → ${formatEval(a)}.`)
  }
  return out.join(' ')
}
