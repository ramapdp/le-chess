import { Chess, type Square } from 'chess.js'
import type { AnalyzedMove, MoveLabel, PositionEval } from '@/shared/types/chess'
import { baseLabel, moveLoss } from './classify'
import { explainMove } from './explain'

export type VarMove = { uci: string; san: string }

/** Menjalankan langkah papan (4 karakter UCI) dari `fen`. ponytail: promosi selalu ke ratu. */
export function playMove(fen: string, raw: string): (VarMove & { fen: string }) | null {
  try {
    const c = new Chess(fen)
    const m = c.move({ from: raw.slice(0, 2) as Square, to: raw.slice(2, 4) as Square, promotion: 'q' })
    return { uci: m.from + m.to + (m.promotion ?? ''), san: m.san, fen: c.fen() }
  } catch {
    return null
  }
}

/** Evaluasi posisi yang sudah selesai (mat atau remis), tanpa engine; null bila game masih berjalan. */
export function terminalEval(fen: string): PositionEval | null {
  const c = new Chess(fen)
  if (!c.isGameOver()) return null
  const eval_ = c.isCheckmate() ? { mate: c.turn() === 'b' ? 1 : -1 } : { cp: 0 }
  return { fen, lines: [{ eval: eval_, pv: [] }] }
}

/** Notasi SAN dari langkah UCI di posisi `fen`; UCI apa adanya bila tidak legal. */
export function uciToSan(fen: string, uci: string): string {
  return playMove(fen, uci)?.san ?? uci
}

/**
 * Menilai langkah buatan pengguna dari evaluasi sebelum/sesudahnya (`ply` = nomor ply langkah itu di game).
 * ponytail: hanya best/excellent/good/inaccuracy/mistake/blunder; book, great, brilliant, miss butuh konteks game asli.
 * Mengembalikan label dan kalimat penjelasan.
 */
export function rateVariationMove(fenBefore: string, move: VarMove, ply: number, before: PositionEval, after: PositionEval): { label: MoveLabel; text: string } {
  const color = ply % 2 === 1 ? 'w' : 'b'
  const best = before.lines[0].pv[0] ?? move.uci
  const label = baseLabel(moveLoss(before.lines[0].eval, after.lines[0].eval, color), move.uci === best)
  const m: AnalyzedMove = { ply, san: move.san, uci: move.uci, eval: after.lines[0].eval, best, label }
  try {
    return { label, text: explainMove(m, fenBefore, before, after) }
  } catch {
    return { label, text: '' }
  }
}
