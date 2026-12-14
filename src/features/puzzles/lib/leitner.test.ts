import { describe, expect, it } from 'vitest'
import type { SavedGame } from '@/features/game-review'
import {
  addCards, DAY_MS, DECK_KEY, dueCards, ensureDeck, grade, loadDeck, MAX_CARDS, nextDue, saveDeck, type Card,
} from './leitner'
import type { Puzzle } from './puzzles'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const ENDING = '8/5k2/8/8/8/2K5/4R3/8 w - - 0 1'
const NOW = 1_000_000
const card = (over: Partial<Card> = {}): Card => ({
  id: 'c', fen: START, line: ['e2e4'], color: 'w', rating: 1200, ply: 3, level: 0, due: NOW, ...over,
})
const puzzle = (fen: string, id = fen): Puzzle => ({ id, fen, line: ['e2e4'], color: 'w', rating: 1200, source: 'game', ply: 3 })

describe('grade', () => {
  it('bersih naik satu level dengan jeda sesuai interval, level 4 tetap', () => {
    const a = grade(card({ level: 0 }), true, NOW)
    expect(a).toMatchObject({ level: 1, due: NOW + 1 * DAY_MS })
    expect(grade(a, true, NOW)).toMatchObject({ level: 2, due: NOW + 3 * DAY_MS })
    expect(grade(card({ level: 3 }), true, NOW)).toMatchObject({ level: 4, due: NOW + 14 * DAY_MS })
    expect(grade(card({ level: 4 }), true, NOW)).toMatchObject({ level: 4, due: NOW + 14 * DAY_MS })
  })
  it('tidak bersih kembali ke level 0 dan jatuh tempo sekarang', () => {
    expect(grade(card({ level: 3, due: NOW + 99 }), false, NOW)).toMatchObject({ level: 0, due: NOW })
  })
})

describe('dueCards / nextDue', () => {
  const deck = [
    card({ id: 'late', due: NOW - 10 }),
    card({ id: 'early', due: NOW - 99 }),
    card({ id: 'future', due: NOW + 5 * DAY_MS }),
    card({ id: 'endgame', fen: ENDING, ply: 40, due: NOW - 1 }),
  ]
  it('hanya yang jatuh tempo, paling lama dulu', () => {
    expect(dueCards(deck, NOW).map((c) => c.id)).toEqual(['early', 'late', 'endgame'])
  })
  it('bisa disaring per fase', () => {
    expect(dueCards(deck, NOW, 'end').map((c) => c.id)).toEqual(['endgame'])
    expect(dueCards(deck, NOW, 'opening').map((c) => c.id)).toEqual(['early', 'late'])
  })
  it('nextDue = jatuh tempo terdekat di masa depan, null bila tidak ada', () => {
    expect(nextDue(deck, NOW)).toBe(NOW + 5 * DAY_MS)
    expect(nextDue([card()], NOW)).toBeNull()
  })
})

describe('addCards', () => {
  it('dedupe lewat FEN dan kartu baru mulai di level 0, jatuh tempo sekarang', () => {
    const deck = addCards([card({ fen: 'A', id: 'a', level: 2 })], [puzzle('A', 'dup'), puzzle('B')], NOW)
    expect(deck.map((c) => c.fen)).toEqual(['A', 'B'])
    expect(deck[0].level).toBe(2)
    expect(deck[1]).toMatchObject({ level: 0, due: NOW, ply: 3 })
  })
  it('dibatasi 300; yang dibuang level tertinggi dengan jatuh tempo terjauh', () => {
    const many = Array.from({ length: MAX_CARDS }, (_, i) => card({ id: `m${i}`, fen: `m${i}`, level: 4, due: NOW + i }))
    const out = addCards(many, [puzzle('new')], NOW)
    expect(out).toHaveLength(MAX_CARDS)
    expect(out.some((c) => c.fen === 'new')).toBe(true)
    expect(out.some((c) => c.fen === `m${MAX_CARDS - 1}`)).toBe(false)
  })
})

describe('penyimpanan dek', () => {
  it('menyimpan dan membaca; data rusak dibaca kosong', () => {
    const kv = mem()
    expect(saveDeck(kv, [card()])).toBe(true)
    expect(loadDeck(kv)).toEqual([card()])
    kv.setItem(DECK_KEY, '{oops')
    expect(loadDeck(kv)).toEqual([])
    kv.setItem(DECK_KEY, JSON.stringify({ version: 1, items: [{ id: 1 }, card()] }))
    expect(loadDeck(kv)).toEqual([card()])
  })

  it('ensureDeck mengisi dari game tersimpan sekali saja', () => {
    const ev = { fen: START, lines: [{ eval: { cp: 0 }, pv: ['e2e4', 'e7e5', 'g1f3'] }] }
    const g = {
      id: 'g',
      result: { fens: [START], evals: [ev], moves: [{ ply: 1, san: 'a3', uci: 'a2a3', best: 'e2e4', label: 'blunder', eval: { cp: -300 } }] },
    } as unknown as SavedGame
    const kv = mem()
    ensureDeck(kv, [g], NOW)
    expect(loadDeck(kv)).toHaveLength(1)
    expect(loadDeck(kv)[0]).toMatchObject({ fen: START, ply: 1, level: 0, due: NOW })
    ensureDeck(kv, [], NOW)
    expect(loadDeck(kv)).toHaveLength(1)
  })
})
