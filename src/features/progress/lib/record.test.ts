import { expect, it } from 'vitest'
import { makeSavedGame, saveGame } from '@/features/game-review/lib/history'
import type { ReviewResult } from '@/features/game-review/lib/review'
import { loadDeck } from '@/features/puzzles'
import { loadDigests } from './digest'
import { recordGame } from './record'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const RESULT = {
  fens: [START],
  evals: [{ fen: START, lines: [{ eval: { cp: 0 }, pv: ['e2e4', 'e7e5', 'g1f3'] }] }],
  moves: [{ ply: 1, san: 'a3', uci: 'a2a3', best: 'e2e4', label: 'blunder', eval: { cp: -300 } }],
  accuracy: { white: 50, black: 60 }, opening: null, leftTheoryPly: null,
} as unknown as ReviewResult
const PGN = '[White "Me"]\n[Black "Opp"]\n[Result "0-1"]\n\n1. a3 e5 0-1'

function setup(username?: string) {
  const kv = mem()
  if (username) kv.setItem('le-chess:lichess-user', username)
  const game = makeSavedGame(PGN, 14, RESULT, 1_000)
  saveGame(kv, game)
  return { kv, game }
}

it('menyimpan digest dan kartu Leitner; mengulang tidak menggandakan', () => {
  const { kv, game } = setup('me')
  recordGame(kv, game, 5)
  recordGame(kv, game, 6)
  expect(loadDigests(kv)).toHaveLength(1)
  expect(loadDigests(kv)[0]).toMatchObject({ color: 'w', result: 'loss' })
  expect(loadDeck(kv)).toHaveLength(1)
})

it('tanpa username yang cocok: tidak ada digest, kartu tetap dibuat', () => {
  const { kv, game } = setup()
  recordGame(kv, game, 5)
  expect(loadDigests(kv)).toEqual([])
  expect(loadDeck(kv)).toHaveLength(1)
})

it('game lama yang masih tersimpan ikut diisi saat pertama kali', () => {
  const { kv } = setup('me')
  const second = makeSavedGame(PGN.replace('a3', 'h3'), 14, RESULT, 2_000)
  saveGame(kv, second)
  recordGame(kv, second, 5)
  expect(loadDigests(kv)).toHaveLength(2)
})
