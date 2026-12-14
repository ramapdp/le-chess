import { Chess } from 'chess.js'
import type { Opening } from '@/shared/types/chess'
import type { ReviewResult } from './review'

export const STORAGE_KEY = 'le-chess:reviews:v1'
export const MAX_GAMES = 10

/** Bagian `Storage` yang dipakai; memudahkan tes tanpa browser. */
export type KV = Pick<Storage, 'getItem' | 'setItem'>

export type GameSummary = {
  white: string
  black: string
  result: string
  accuracy: ReviewResult['accuracy']
  opening: Opening | null
}

export type SavedGame = {
  id: string
  savedAt: number
  pgn: string
  depth: number
  summary: GameSummary
  result: ReviewResult
}

const named = (v: string | undefined, fallback: string) => (v && v !== '?' ? v : fallback)

export function makeSavedGame(pgn: string, depth: number, result: ReviewResult, now: number = Date.now()): SavedGame {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    // PGN sudah lolos review, tetapi header tidak boleh membuat penyimpanan gagal.
  }
  const h = chess.getHeaders()
  return {
    // Bukan crypto.randomUUID: tidak tersedia di HTTP non-localhost (uji di HP lewat IP laptop).
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: now,
    pgn,
    depth,
    summary: {
      white: named(h.White, 'Putih'),
      black: named(h.Black, 'Hitam'),
      result: h.Result ?? '*',
      accuracy: result.accuracy,
      opening: result.opening,
    },
    result,
  }
}

const isSaved = (g: unknown): g is SavedGame => {
  const x = g as SavedGame | null
  return !!x && typeof x.id === 'string' && typeof x.pgn === 'string' && !!x.summary && Array.isArray(x.result?.moves)
}

function read(kv: KV): SavedGame[] {
  try {
    const data = JSON.parse(kv.getItem(STORAGE_KEY) ?? 'null')
    return data?.version === 1 && Array.isArray(data.games) ? data.games.filter(isSaved) : []
  } catch {
    return []
  }
}

function write(kv: KV, games: SavedGame[]): boolean {
  try {
    kv.setItem(STORAGE_KEY, JSON.stringify({ version: 1, games }))
    return true
  } catch {
    return false
  }
}

export const listGames = read
export const getGame = (kv: KV, id: string) => read(kv).find((g) => g.id === id)

/**
 * Menyimpan di depan daftar. PGN dan depth yang sama menggantikan entri lama; maksimal MAX_GAMES.
 * Kuota penuh: entri tertua dibuang sampai muat. Bila game sendirian pun tidak muat, penyimpanan tidak berubah.
 */
export function saveGame(kv: KV, game: SavedGame): boolean {
  const rest = read(kv).filter((g) => !(g.pgn === game.pgn && g.depth === game.depth))
  let games = [game, ...rest].slice(0, MAX_GAMES)
  while (!write(kv, games)) {
    if (games.length <= 1) return false
    games = games.slice(0, -1)
  }
  return true
}

export function removeGame(kv: KV, id: string): void {
  write(kv, read(kv).filter((g) => g.id !== id))
}

/** `localStorage`, atau null bila tidak tersedia (mode privat tertentu, atau tanpa window). */
export function browserStorage(): KV | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}
