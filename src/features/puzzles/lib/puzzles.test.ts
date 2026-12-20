import { expect, test } from 'vitest'
import type { SavedGame } from '@/features/game-review'
import { applyResult, puzzlesFrom, START_STATS, trimLine } from './puzzles'

const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const mv = (ply: number, label: string, uci: string, best: string) => ({ ply, san: 'x', uci, best, label, eval: { cp: -300 } })
const ev = (pv: string[]) => ({ fen: start, lines: [{ eval: { cp: 0 }, pv }] })

test('hanya langkah salah dengan best berbeda; fen kembar dibuang; PV jadi solusi', () => {
  const g = { id: 'g', result: {
    fens: [start, start, start],
    evals: [ev(['e2e4', 'e7e5', 'g1f3']), ev(['e2e4']), ev(['b2b3'])],
    moves: [mv(1, 'blunder', 'a2a3', 'e2e4'), mv(2, 'good', 'a7a6', 'e7e5'), mv(3, 'mistake', 'b2b3', 'b2b3')],
  } } as unknown as SavedGame
  const p = puzzlesFrom([g])
  expect(p).toHaveLength(1)
  expect(p[0]).toMatchObject({ line: ['e2e4', 'e7e5', 'g1f3'], color: 'w', id: 'g:1' })
})

test('trimLine membuang langkah ilegal dan menjaga panjang ganjil', () => {
  expect(trimLine(start, ['e2e4', 'e7e5', 'e2e4'])).toEqual(['e2e4'])
  expect(trimLine(start, ['e2e4', 'e7e5'])).toEqual(['e2e4'])
})

test('rating naik bila bersih, turun bila gagal, streak reset', () => {
  const a = applyResult(START_STATS, 1000, true)
  expect(a).toMatchObject({ rating: 1012, streak: 1, solved: 1 })
  expect(applyResult(a, 1000, false)).toMatchObject({ streak: 0, failed: 1, bestStreak: 1 })
  expect(applyResult(a, 1000, false).rating).toBeLessThan(a.rating)
})

test('puzzlesFrom mengisi kind lewat klasifikator; posisi bila data tak mendukung', () => {
  const g = { id: 'g', result: {
    fens: [start],
    evals: [ev(['e2e4', 'e7e5', 'g1f3']), ev(['e2e4'])],
    moves: [mv(1, 'blunder', 'a2a3', 'e2e4')],
  } } as unknown as SavedGame
  expect(puzzlesFrom([g])[0].kind).toBe('posisi')
  expect(puzzlesFrom([g])[0].explain).toContain('Blunder')
})

test('hanya kesalahan sisimu; game tanpa namamu dilewati; tanpa username kedua sisi', () => {
  const black = start.replace(' w ', ' b ')
  const g = { id: 'g', summary: { white: 'Aku', black: 'Lawan' }, result: {
    fens: [start, black],
    evals: [ev(['e2e4']), { fen: black, lines: [{ eval: { cp: 0 }, pv: ['e7e5'] }] }],
    moves: [mv(1, 'blunder', 'a2a3', 'e2e4'), mv(2, 'blunder', 'a7a6', 'e7e5')],
  } } as unknown as SavedGame
  expect(puzzlesFrom([g], ['aku']).map((p) => p.color)).toEqual(['w'])
  expect(puzzlesFrom([g], ['lawan']).map((p) => p.color)).toEqual(['b'])
  expect(puzzlesFrom([g], ['orang lain'])).toEqual([])
  expect(puzzlesFrom([g])).toHaveLength(2)
})
