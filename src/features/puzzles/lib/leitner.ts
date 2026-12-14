import type { SavedGame } from '@/features/game-review'
import { phaseOf, type Phase } from '@/shared/lib/phase'
import type { Color } from '@/shared/types/chess'
import { puzzlesFrom, type Puzzle } from './puzzles'

type KV = Pick<Storage, 'getItem' | 'setItem'>

export const DECK_KEY = 'le-chess:leitner:v1'
export const MAX_CARDS = 300
export const DAY_MS = 86_400_000
/** Jeda (hari) sampai muncul lagi, per level. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 14] as const
export type Level = 0 | 1 | 2 | 3 | 4

/** Puzzle kesalahan sendiri + status jadwalnya. Menyalin FEN dan solusi: tetap ada setelah game asalnya terdorong keluar. */
export type Card = {
  id: string; fen: string; line: string[]; color: Color; rating: number; san?: string
  /** Ply langkah salah di game asal; dipakai untuk menentukan fase. */
  ply: number
  level: Level
  /** ms epoch; jatuh tempo bila <= sekarang. */
  due: number
}

export const cardFrom = (p: Puzzle, now: number): Card => ({
  id: p.id, fen: p.fen, line: p.line, color: p.color, rating: p.rating, san: p.san, ply: p.ply ?? 0, level: 0, due: now,
})

export const toPuzzle = (c: Card): Puzzle => ({
  id: c.id, fen: c.fen, line: c.line, color: c.color, rating: c.rating, san: c.san, ply: c.ply, source: 'game',
})

/** Menambah kartu yang FEN-nya belum ada; di atas batas, yang dibuang: level tertinggi lalu jatuh tempo terjauh. */
export function mergeCards(deck: Card[], extra: Card[]): Card[] {
  const seen = new Set(deck.map((c) => c.fen))
  const all = [...deck]
  for (const c of extra) {
    if (seen.has(c.fen)) continue
    seen.add(c.fen)
    all.push(c)
  }
  return all.length <= MAX_CARDS ? all : [...all].sort((a, b) => a.level - b.level || a.due - b.due).slice(0, MAX_CARDS)
}

export const addCards = (deck: Card[], puzzles: Puzzle[], now: number): Card[] =>
  mergeCards(deck, puzzles.map((p) => cardFrom(p, now)))

/** Bersih naik satu level (maks 4); selain itu kembali ke level 0 dan jatuh tempo sekarang. */
export function grade(card: Card, clean: boolean, now: number): Card {
  const level = (clean ? Math.min(4, card.level + 1) : 0) as Level
  return { ...card, level, due: now + INTERVAL_DAYS[level] * DAY_MS }
}

export function dueCards(deck: Card[], now: number, phase?: Phase): Card[] {
  return deck
    .filter((c) => c.due <= now && (!phase || phaseOf(c.fen, c.ply) === phase))
    .sort((a, b) => a.due - b.due)
}

/** Jatuh tempo terdekat di masa depan; null bila tidak ada. */
export function nextDue(deck: Card[], now: number): number | null {
  const future = deck.filter((c) => c.due > now).map((c) => c.due)
  return future.length ? Math.min(...future) : null
}

export const isCard = (c: unknown): c is Card => {
  const x = c as Card | null
  return (
    !!x && typeof x.id === 'string' && typeof x.fen === 'string' && Array.isArray(x.line) && typeof x.ply === 'number' &&
    typeof x.due === 'number' && [0, 1, 2, 3, 4].includes(x.level)
  )
}

export function loadDeck(kv: Pick<Storage, 'getItem'>): Card[] {
  try {
    const data = JSON.parse(kv.getItem(DECK_KEY) ?? 'null')
    return data?.version === 1 && Array.isArray(data.items) ? data.items.filter(isCard) : []
  } catch {
    return []
  }
}

export function saveDeck(kv: Pick<Storage, 'setItem'>, deck: Card[]): boolean {
  try {
    kv.setItem(DECK_KEY, JSON.stringify({ version: 1, items: deck }))
    return true
  } catch {
    return false
  }
}

/** Pemakaian pertama: isi dari game yang masih tersimpan. Tidak menulis bila belum ada puzzle, supaya dicoba lagi nanti. */
export function ensureDeck(kv: KV, games: SavedGame[], now: number): void {
  try {
    if (kv.getItem(DECK_KEY) !== null) return
  } catch {
    return
  }
  const deck = addCards([], puzzlesFrom(games), now)
  if (deck.length) saveDeck(kv, deck)
}
