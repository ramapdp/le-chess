import { expect, test } from 'vitest'
import { decode, pickNear, type Row } from './lichess'

const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const row = (id: string, rating: number, moves = 'e2e4 e7e5'): Row => [id, start, moves, rating, [0]]

test('decode: langkah pertama dimainkan lawan, sisanya solusi; baris rusak dan genap dibuang', () => {
  const db = decode({ themes: ['fork'], puzzles: [row('a', 1000), row('bad', 1000, 'e2e5 e7e5'), row('even', 1000, 'e2e4 e7e5 g1f3')] })
  expect(db.puzzles).toHaveLength(1)
  expect(db.puzzles[0]).toMatchObject({ id: 'a', color: 'b', line: ['e7e5'], lastMove: 'e2e4', themes: ['fork'] })
})

test('pickNear: terdekat, lewati yang sudah dilihat, melebar bila kosong, null bila habis', () => {
  const db = decode({ themes: ['fork'], puzzles: [row('lo', 800), row('mid', 1500), row('hi', 2400)] })
  expect(pickNear(db, 1490, new Set())?.id).toBe('mid')
  expect(pickNear(db, 1490, new Set(['mid']))?.id).toMatch(/lo|hi/)
  expect(pickNear(db, 1490, new Set(['lo', 'mid', 'hi']))).toBeNull()
  expect(pickNear(db, 1490, new Set(), 'pin')).toBeNull()
})
