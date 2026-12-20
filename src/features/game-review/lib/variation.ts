import { Chess, type Square } from 'chess.js'
import type { MoveLabel, PositionEval } from '@/shared/types/chess'
import { classifyGame } from './classifyGame'
import { explainMove, play } from './explain'
import { epd, moveInfo, type ReviewResult } from './review'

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
 * Menilai langkah-langkah variasi dengan aturan yang sama seperti game asli: `classifyGame` dijalankan atas
 * game sampai `base` disambung variasi (Great, Miss, dan Book butuh langkah sebelumnya). `varEvals` dikunci FEN.
 * Elemen null selama evaluasi posisi sampai langkah itu belum lengkap.
 */
export function rateVariation(
  v: { base: number; fens: string[]; moves: VarMove[] },
  game: Pick<ReviewResult, 'fens' | 'evals' | 'moves'>,
  varEvals: Record<string, PositionEval>,
  isBook: (epd: string) => boolean,
): ({ label: MoveLabel; text: string } | null)[] {
  const ucis = [...game.moves.slice(0, v.base), ...v.moves].map((m) => m.uci)
  const fens = [...game.fens.slice(0, v.base), ...v.fens]
  const evals = [...game.evals.slice(0, v.base + 1), ...v.fens.slice(1).map((f) => varEvals[f])]
  const gap = evals.findIndex((e) => !e)
  const rated = (gap < 0 ? evals.length : gap) - 1
  const infos = ucis.slice(0, rated).map((uci, i) => {
    const m = play(new Chess(fens[i]), uci)
    return moveInfo(m, i + 1, i < v.base ? game.moves[i].label === 'book' : isBook(epd(m.after)))
  })
  const { moves } = classifyGame(infos, evals.slice(0, rated + 1))
  return v.moves.map((_, k) => {
    const i = v.base + k
    if (i >= rated) return null
    let text = ''
    try { text = explainMove(moves[i], fens[i], evals[i], evals[i + 1]) } catch { /* label tetap tampil */ }
    return { label: moves[i].label, text }
  })
}
