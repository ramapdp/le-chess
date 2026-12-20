import { Chess, type Square } from 'chess.js'
import { LABEL_META, moveLoss } from '@/features/game-review'
import type { Color, MoveEval, MoveLabel } from '@/shared/types/chess'
import { parseUci } from './trainer'
import { type Msg } from '@/shared/i18n'

export type Level = 'mudah' | 'sedang' | 'kuat'
export const LEVEL_ORDER: Level[] = ['mudah', 'sedang', 'kuat']
export const LEVEL_NAMES: Record<Level, Msg> = { mudah: 'Mudah', sedang: 'Sedang', kuat: 'Kuat' }
/** maxLoss dalam poin persen peluang menang. */
export const LEVELS: Record<Level, { pickSecond: number; maxLoss: number }> = {
  kuat: { pickSecond: 0, maxLoss: 0 },
  sedang: { pickSecond: 0.25, maxLoss: 10 },
  mudah: { pickSecond: 0.5, maxLoss: 25 },
}

/**
 * Memilih balasan lawan dari baris analisis (terbaik dulu). `color` = warna yang melangkah.
 * ponytail: hanya memilih antara dua langkah teratas; pembatas kekuatan UCI `Skill Level` bila lawan terasa terlalu kuat.
 */
export function pickMove(
  lines: { uci: string; eval: MoveEval }[],
  level: Level,
  color: Color,
  rng: () => number = Math.random,
): string {
  const [first, second] = lines
  if (!second) return first.uci
  const { pickSecond, maxLoss } = LEVELS[level]
  return rng() < pickSecond && moveLoss(first.eval, second.eval, color) <= maxLoss ? second.uci : first.uci
}

export type GameEnd = {
  result: 'menang' | 'kalah' | 'remis'
  reason: 'skakmat' | 'pat' | 'material' | 'pengulangan' | 'lima-puluh' | 'menyerah' | 'waktu'
}

/** Memutar ulang semua langkah (agar pengulangan dan aturan 50 langkah akurat). null bila game berjalan. */
export function gameStatus(moves: string[], userColor: Color, startFen?: string): GameEnd | null {
  const g = new Chess(startFen)
  for (const u of moves) g.move(parseUci(u))
  if (g.isCheckmate()) return { result: g.turn() === userColor ? 'kalah' : 'menang', reason: 'skakmat' }
  if (g.isStalemate()) return { result: 'remis', reason: 'pat' }
  if (g.isInsufficientMaterial()) return { result: 'remis', reason: 'material' }
  if (g.isThreefoldRepetition()) return { result: 'remis', reason: 'pengulangan' }
  if (g.isDrawByFiftyMoves()) return { result: 'remis', reason: 'lima-puluh' }
  return null
}

export function tally(labels: MoveLabel[]): Record<MoveLabel, number> {
  const out = Object.fromEntries(Object.keys(LABEL_META).map((l) => [l, 0])) as Record<MoveLabel, number>
  for (const l of labels) out[l]++
  return out
}

export function pgnOf(moves: string[], end: GameEnd | null, userColor: Color, startFen?: string): string {
  const g = new Chess(startFen)
  for (const u of moves) g.move(parseUci(u))
  const white = userColor === 'w'
  const result = !end ? '*' : end.result === 'remis' ? '1/2-1/2' : (end.result === 'menang') === white ? '1-0' : '0-1'
  g.setHeader('White', white ? 'Kamu' : 'Stockfish')
  g.setHeader('Black', white ? 'Stockfish' : 'Kamu')
  g.setHeader('Result', result)
  const pgn = g.pgn().trimEnd()
  return pgn.endsWith(result) ? pgn : `${pgn} ${result}` // jaga token hasil di akhir movetext
}

export function fenOf(moves: string[], startFen?: string): string {
  const g = new Chess(startFen)
  for (const u of moves) g.move(parseUci(u))
  return g.fen()
}

/** UCI dari langkah papan `raw` (4 karakter). ponytail: promosi selalu ke ratu; dialog pilihan bila nanti dibutuhkan. */
export function queenPromo(fen: string, raw: string): string {
  const piece = new Chess(fen).get(raw.slice(0, 2) as Square)
  const rank = raw[3]
  return piece?.type === 'p' && (rank === '8' || rank === '1') ? `${raw}q` : raw
}
