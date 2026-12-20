import { Chess } from 'chess.js'
import { explainOfMove, kindOfMove, moveLoss, type Kind, type SavedGame } from '@/features/game-review'
import type { Color } from '@/shared/types/chess'
import { sideOf } from '@/features/progress/lib/identity'
import { inIndonesian } from '@/shared/i18n'

/** `line` = solusi dalam UCI, langkah pertama milik pemecah; selalu berjumlah ganjil (berakhir di langkah pemecah). */
export type Puzzle = {
  id: string; fen: string; line: string[]; color: Color; rating: number
  /** 'game': dari kesalahan sendiri (san/gameId/ply terisi). 'lichess': dari database Lichess (themes/lastMove terisi). */
  source: 'game' | 'lichess'
  san?: string; gameId?: string; ply?: number; themes?: string[]
  /** Jenis kesalahan (hanya sumber 'game'). */
  kind?: Kind
  /** Alasan langkahmu salah (sumber 'game'); kosong bila evaluasinya tak tersimpan. */
  explain?: string
  /** Langkah lawan yang memicu puzzle (UCI), disorot di papan. */
  lastMove?: string
}

const BAD = new Set(['mistake', 'blunder', 'miss'])
const MAX_LINE = 5 // 3 langkah pemecah; PV lebih panjang makin tidak pasti

/** Potong PV di langkah ilegal pertama, lalu ke panjang ganjil. */
export function trimLine(fen: string, pv: string[]): string[] {
  const chess = new Chess(fen)
  const ok: string[] = []
  for (const uci of pv.slice(0, MAX_LINE)) {
    try {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    } catch {
      break
    }
    ok.push(uci)
  }
  return ok.length % 2 ? ok : ok.slice(0, -1)
}

/** Kesalahan makin besar = puzzle makin mudah (jawabannya jelas lebih baik). Skala lokal, bukan rating resmi. */
export const puzzleRating = (loss: number) => Math.round(Math.min(1900, Math.max(800, 1900 - loss * 12)))

/**
 * Setiap langkah salahmu di game tersimpan jadi puzzle: lanjutan terbaik engine dari posisi sebelum langkah itu.
 * Bila username import diketahui, hanya sisimu yang diambil dan game tanpa namamu dilewati (seperti laporan).
 * Tanpa username (hanya pernah menempel PGN) sisimu tak bisa dikenali, jadi kedua sisi diambil.
 */
export function puzzlesFrom(games: SavedGame[], usernames: string[] = []): Puzzle[] {
  const seen = new Set<string>()
  const out: Puzzle[] = []
  for (const g of games) {
    const mine = usernames.length ? sideOf(g.summary.white, g.summary.black, usernames) : null
    if (usernames.length && !mine) continue
    const { moves, fens, evals } = g.result
    for (const m of moves) {
      if (!BAD.has(m.label) || !m.best || m.best === m.uci) continue
      const fen = fens[m.ply - 1]
      const top = evals[m.ply - 1]?.lines[0]
      if (!fen || !top || seen.has(fen)) continue
      const color = fen.split(' ')[1] as Color
      if (mine && color !== mine) continue
      const line = trimLine(fen, top.pv[0] === m.best ? top.pv : [m.best])
      if (!line.length) continue
      seen.add(fen)
      out.push({
        id: `${g.id}:${m.ply}`, fen, line, color, source: 'game', san: m.san, gameId: g.id, ply: m.ply,
        rating: puzzleRating(moveLoss(top.eval, m.eval, color)), kind: kindOfMove(g.result, m), explain: inIndonesian(() => explainOfMove(g.result, m)),
      })
    }
  }
  return out
}

export type Stats = { rating: number; streak: number; bestStreak: number; solved: number; failed: number }
export const START_STATS: Stats = { rating: 1000, streak: 0, bestStreak: 0, solved: 0, failed: 0 }

/** Elo sederhana (K=24) terhadap rating puzzle. `clean` = benar tanpa petunjuk, solusi, atau salah langkah. */
export function applyResult(s: Stats, puzzleRating: number, clean: boolean): Stats {
  const expected = 1 / (1 + 10 ** ((puzzleRating - s.rating) / 400))
  const streak = clean ? s.streak + 1 : 0
  return {
    rating: Math.max(100, s.rating + Math.round(24 * ((clean ? 1 : 0) - expected))),
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    solved: s.solved + (clean ? 1 : 0),
    failed: s.failed + (clean ? 0 : 1),
  }
}

/** Statistik terpisah per sumber: skala rating game sendiri tidak sama dengan puzzle Lichess. */
const key = (source: Puzzle['source']) => (source === 'game' ? 'le-chess:puzzle-stats:v1' : 'le-chess:puzzle-stats:lichess:v1')
export function loadStats(kv: Pick<Storage, 'getItem'>, source: Puzzle['source']): Stats {
  try {
    return { ...START_STATS, ...JSON.parse(kv.getItem(key(source)) ?? '{}') }
  } catch {
    return START_STATS
  }
}
export const saveStats = (kv: Pick<Storage, 'setItem'>, source: Puzzle['source'], s: Stats) => {
  try { kv.setItem(key(source), JSON.stringify(s)) } catch { /* kuota penuh: statistik sesi ini tidak tersimpan */ }
}
