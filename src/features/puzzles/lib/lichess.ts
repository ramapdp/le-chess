import { Chess } from 'chess.js'
import type { Puzzle } from './puzzles'
import { type Msg } from '@/shared/i18n'

/** Baris di public/puzzles.json: [id, fen sebelum langkah lawan, langkah UCI dipisah spasi, rating, indeks tema]. */
export type Row = [string, string, string, number, number[]]
export type PuzzleDb = { themes: string[]; puzzles: Puzzle[] }

export const THEME_LABELS: Record<string, Msg> = {
  mateIn1: 'Mat 1 langkah', mateIn2: 'Mat 2 langkah', mateIn3: 'Mat 3 langkah', fork: 'Garpu', pin: 'Pin', skewer: 'Skewer',
  discoveredAttack: 'Serangan tersingkap', hangingPiece: 'Bidak menggantung', backRankMate: 'Mat baris belakang',
  sacrifice: 'Korban', deflection: 'Pengalihan', trappedPiece: 'Bidak terperangkap', promotion: 'Promosi',
  opening: 'Bukaan', middlegame: 'Tengah permainan', endgame: 'Akhir permainan',
}

/** Lichess: langkah pertama milik lawan (memicu puzzle), sisanya solusi pemecah. Baris rusak dilewati. */
export function decode(data: { themes: string[]; puzzles: Row[] }): PuzzleDb {
  const puzzles: Puzzle[] = []
  for (const [id, start, moves, rating, themeIdx] of data.puzzles) {
    try {
      const [first, ...line] = moves.split(' ')
      if (line.length % 2 === 0) continue // solusi harus berakhir di langkah pemecah
      const c = new Chess(start)
      c.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] })
      puzzles.push({
        id, fen: c.fen(), line, color: c.turn(), rating, source: 'lichess', lastMove: first,
        themes: themeIdx.map((i) => data.themes[i]),
      })
    } catch { /* baris rusak */ }
  }
  return { themes: data.themes, puzzles }
}

let cached: Promise<PuzzleDb> | null = null
/** Memuat `/puzzles.json` sekali per sesi. Kegagalan tidak disimpan, jadi pemanggilan berikutnya mencoba lagi. */
export function loadPuzzleDb(): Promise<PuzzleDb> {
  cached ??= fetch('/puzzles.json')
    .then((r) => { if (!r.ok) throw new Error(`puzzles.json ${r.status}`); return r.json() })
    .then(decode)
    .catch((e) => { cached = null; throw e })
  return cached
}

/**
 * Puzzle acak yang ratingnya terdekat dengan `target` (jendela ±100, melebar sampai ada), belum pernah muncul di `seen`.
 * null bila semua puzzle (yang cocok tema) sudah dipakai. `rand` bisa diganti untuk tes.
 */
export function pickNear(db: PuzzleDb, target: number, seen: Set<string>, theme?: string, rand = Math.random): Puzzle | null {
  const pool = db.puzzles.filter((p) => !seen.has(p.id) && (!theme || p.themes?.includes(theme)))
  if (!pool.length) return null
  for (let w = 100; ; w *= 2) {
    const near = pool.filter((p) => Math.abs(p.rating - target) <= w)
    if (near.length) return near[Math.floor(rand() * near.length)]
  }
}
