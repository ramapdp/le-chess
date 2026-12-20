import { explainOfMove, KINDS, kindOfMove, type Kind, type SavedGame } from '@/features/game-review'
import { phaseOf, type Phase } from '@/shared/lib/phase'
import type { Color } from '@/shared/types/chess'
import { puzzlesFrom, type Puzzle } from './puzzles'
import { loadUsernames, sideOf } from '@/features/progress/lib/identity'
import { inIndonesian } from '@/shared/i18n'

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
  /** Jenis kesalahan; kosong bila belum diklasifikasi. */
  kind?: Kind
  /** Alasan langkahmu salah; kosong bila belum ada. */
  explain?: string
  level: Level
  /** ms epoch; jatuh tempo bila <= sekarang. */
  due: number
}

export const cardFrom = (p: Puzzle, now: number): Card => ({
  id: p.id, fen: p.fen, line: p.line, color: p.color, rating: p.rating, san: p.san, ply: p.ply ?? 0, kind: p.kind, explain: p.explain, level: 0, due: now,
})

export const toPuzzle = (c: Card): Puzzle => ({
  id: c.id, fen: c.fen, line: c.line, color: c.color, rating: c.rating, san: c.san, ply: c.ply, kind: c.kind, explain: c.explain, source: 'game',
})

/**
 * Menambah kartu yang FEN-nya belum ada; FEN yang sudah ada hanya dilengkapi `kind` dan `explain` bila belum punya.
 * Di atas batas, yang dibuang: level tertinggi lalu jatuh tempo terjauh.
 */
export function mergeCards(deck: Card[], extra: Card[]): Card[] {
  const all = [...deck]
  const at = new Map(all.map((c, i) => [c.fen, i]))
  for (const c of extra) {
    const i = at.get(c.fen)
    if (i === undefined) {
      at.set(c.fen, all.length)
      all.push(c)
    } else if ((!all[i].kind && c.kind) || (!all[i].explain && c.explain)) {
      all[i] = { ...all[i], kind: all[i].kind ?? c.kind, explain: all[i].explain ?? c.explain }
    }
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

export function dueCards(deck: Card[], now: number, filter: { phase?: Phase; kind?: Kind } = {}): Card[] {
  return deck
    .filter((c) =>
      c.due <= now &&
      (!filter.phase || phaseOf(c.fen, c.ply) === filter.phase) &&
      (!filter.kind || c.kind === filter.kind))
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
    typeof x.due === 'number' && [0, 1, 2, 3, 4].includes(x.level) && (x.kind === undefined || KINDS.includes(x.kind)) &&
    (x.explain === undefined || typeof x.explain === 'string')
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

/** Mengisi `kind` dan `explain` kartu lama dari game penuh yang masih tersimpan (id kartu = `gameId:ply`). Array yang sama bila tak ada perubahan. */
export function fillKinds(deck: Card[], games: SavedGame[]): Card[] {
  const byId = new Map(games.map((g) => [g.id, g]))
  let changed = false
  const out = deck.map((c) => {
    if (c.kind && c.explain) return c
    const g = byId.get(c.id.slice(0, c.id.lastIndexOf(':')))
    const m = g?.result.moves.find((x) => x.ply === c.ply)
    if (!g || !m) return c
    const kind = c.kind ?? kindOfMove(g.result, m)
    const explain = c.explain ?? inIndonesian(() => explainOfMove(g.result, m))
    if (kind === c.kind && explain === c.explain) return c
    changed = true
    return { ...c, kind, explain }
  })
  return changed ? out : deck
}

/**
 * Membuang kartu milik lawan yang terlanjur masuk. Hanya bila game asalnya masih tersimpan dan sisimu dikenali;
 * selain itu kartu dibiarkan. Array yang sama bila tak ada perubahan.
 */
export function dropOpponentCards(deck: Card[], games: SavedGame[], usernames: string[]): Card[] {
  const sides = new Map(games.map((g) => [g.id, sideOf(g.summary?.white ?? '', g.summary?.black ?? '', usernames)]))
  const out = deck.filter((c) => {
    const mine = sides.get(c.id.slice(0, c.id.lastIndexOf(':')))
    return !mine || c.color === mine
  })
  return out.length === deck.length ? deck : out
}

/**
 * Pemakaian pertama: isi dari game yang masih tersimpan. Tidak menulis bila belum ada puzzle, supaya dicoba lagi nanti.
 * Bila kunci sudah ada: lengkapi `kind` dan `explain` kartu lama, dan buang kartu lawan.
 */
export function ensureDeck(kv: KV, games: SavedGame[], now: number): void {
  let exists: boolean
  try {
    exists = kv.getItem(DECK_KEY) !== null
  } catch {
    return
  }
  if (exists) {
    const deck = loadDeck(kv)
    const filled = dropOpponentCards(fillKinds(deck, games), games, loadUsernames(kv))
    if (filled !== deck) saveDeck(kv, filled)
    return
  }
  const deck = addCards([], puzzlesFrom(games, loadUsernames(kv)), now)
  if (deck.length) saveDeck(kv, deck)
}
