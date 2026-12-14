import { Chess } from 'chess.js'
import type { Color } from '@/shared/types/chess'
import { CONFIG } from './config'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

/** Selisih material (milik `color` dikurangi milik lawan) dari FEN. P=1, N=3, B=3, R=5, Q=9. */
export function materialBalance(fen: string, color: Color): number {
  let bal = 0
  for (const ch of fen.split(' ')[0]) {
    const v = VALUE[ch.toLowerCase()]
    if (!v) continue
    const isWhitePiece = ch === ch.toUpperCase()
    bal += isWhitePiece === (color === 'w') ? v : -v
  }
  return bal
}

type Args = {
  fenBefore: string
  fenAfter: string
  /** Garis utama engine dari posisi SETELAH langkah (UCI). pv[0] adalah langkah lawan. */
  pv: string[]
  color: Color
}

/** Pengorbanan: selisih material pemain turun >= ambang di akhir garis utama dibanding sebelum langkah. */
export function isSacrifice({ fenBefore, fenAfter, pv, color }: Args): boolean {
  let line = pv.slice(0, CONFIG.sacrificeMaxPly)
  if (line.length % 2 === 1) line = line.slice(0, -1) // akhiri dengan langkah pemain
  if (line.length < 2) return false
  try {
    const chess = new Chess(fenAfter)
    for (const uci of line) {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    }
    const deficit = materialBalance(fenBefore, color) - materialBalance(chess.fen(), color)
    return deficit >= CONFIG.brilliant.minMaterialDeficit
  } catch {
    return false // FEN atau garis tidak valid: bukan pengorbanan
  }
}
