import type { Color, MoveEval } from '@/shared/types/chess'

export type ParsedInfo = { multipv: number; depth: number; eval: MoveEval; pv: string[] }

export function sideToMove(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w'
}

/**
 * Urai satu baris `info` dari engine. Skor Stockfish dari sisi yang sedang jalan;
 * diubah ke sudut pandang putih. Baris tanpa skor/pv, atau skor parsial (lower/upperbound), diabaikan.
 */
export function parseInfo(line: string, stm: Color): ParsedInfo | null {
  if (!line.startsWith('info ') || /\b(lowerbound|upperbound)\b/.test(line)) return null
  const depth = /\bdepth (\d+)/.exec(line)
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line)
  const pv = /\bpv ((?:[a-h][1-8][a-h][1-8][qrbn]? ?)+)/.exec(line)
  if (!depth || !score || !pv) return null
  const sign = stm === 'w' ? 1 : -1
  const value = Number(score[2]) * sign || 0 // `|| 0` menghindari -0
  const multipv = Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1)
  return {
    multipv,
    depth: Number(depth[1]),
    eval: score[1] === 'cp' ? { cp: value } : { mate: value },
    pv: pv[1].trim().split(' '),
  }
}
