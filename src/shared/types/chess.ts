export type Color = 'w' | 'b'

export type Opening = { eco: string; name: string }

export type MoveLabel =
  | 'brilliant' | 'great' | 'best' | 'excellent' | 'good'
  | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder'

/** Selalu dari sudut pandang PUTIH. mate > 0: putih memberi mat. mate < 0: hitam memberi mat. */
export type MoveEval = { cp: number } | { mate: number }

export type PositionEval = {
  fen: string
  /** lines[0] = terbaik. pv dalam UCI. */
  lines: { eval: MoveEval; pv: string[] }[]
}

export type AnalyzedMove = {
  ply: number
  san: string
  uci: string
  /** Evaluasi setelah langkah dimainkan (sudut pandang putih). */
  eval: MoveEval
  /** Langkah terbaik engine dari posisi sebelum langkah (UCI). */
  best: string
  label: MoveLabel
}
