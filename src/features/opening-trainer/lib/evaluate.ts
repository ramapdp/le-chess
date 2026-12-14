import { Chess } from 'chess.js'
import { baseLabel, CONFIG, moveLoss } from '@/features/game-review'
import type { Engine } from '@/shared/engine/engine'
import type { MoveEval, MoveLabel, PositionEval } from '@/shared/types/chess'
import { parseUci } from './trainer'

export type Deviation = {
  label: MoveLabel
  /** Penurunan peluang menang bagi pemain yang melangkah, dalam poin persen. */
  loss: number
  /** Langkah terbaik menurut engine, dalam SAN. */
  best: string
  isBest: boolean
}

/** Penilaian murni dari dua analisis. `after` null berarti langkah mengakhiri game (skakmat atau remis). */
export function deviationFrom(before: PositionEval, after: PositionEval | null, fenBefore: string, uci: string): Deviation {
  const game = new Chess(fenBefore)
  const color = game.turn()
  const bestUci = before.lines[0].pv[0] ?? uci
  const best = new Chess(fenBefore).move(parseUci(bestUci)).san

  game.move(parseUci(uci))
  let afterEval: MoveEval
  if (game.isCheckmate()) afterEval = { mate: color === 'w' ? 1 : -1 } // posisi akhir tidak dikirim ke engine
  else if (game.isGameOver()) afterEval = { cp: 0 }
  else if (after) afterEval = after.lines[0].eval
  else throw new Error('Analisis sesudah langkah wajib bila game belum berakhir')

  const loss = moveLoss(before.lines[0].eval, afterEval, color)
  const isBest = uci === bestUci
  return { label: baseLabel(loss, isBest), loss, best, isBest }
}

/**
 * Menilai langkah di luar teori: dua analisis (sebelum dan sesudah langkah) dengan rumus yang sama seperti review.
 * Mengembalikan null bila engine gagal; AbortError diteruskan agar pembatalan terdeteksi pemanggil.
 */
export async function evaluateDeviation(engine: Engine, fenBefore: string, uci: string): Promise<Deviation | null> {
  try {
    const before = await engine.analyze({ fen: fenBefore, depth: CONFIG.depth.min, multiPv: 1 })
    const game = new Chess(fenBefore)
    game.move(parseUci(uci))
    const after = game.isGameOver() ? null : await engine.analyze({ fen: game.fen(), depth: CONFIG.depth.min, multiPv: 1 })
    return deviationFrom(before, after, fenBefore, uci)
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return null
  }
}
