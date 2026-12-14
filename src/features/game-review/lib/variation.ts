import { Chess, type Square } from 'chess.js'
import type { PositionEval } from '@/shared/types/chess'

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
