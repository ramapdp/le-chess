import { expect, test } from 'vitest'
import { nonPawnMaterial, phaseOf } from './phase'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const ENDING = '8/5k2/8/8/8/2K5/4R3/8 w - - 0 1' // satu benteng
const MIDDLE = 'r2q1rk1/pp3ppp/8/8/8/8/PP3PPP/R2Q1RK1 w - - 0 1' // 2R+Q per sisi

test('material non-pion dihitung dari FEN', () => {
  expect(nonPawnMaterial(START)).toBe(62)
  expect(nonPawnMaterial(ENDING)).toBe(5)
})

test('ply <= 24 selalu pembukaan, bahkan bila materialnya sedikit', () => {
  expect(phaseOf(START, 1)).toBe('opening')
  expect(phaseOf(ENDING, 24)).toBe('opening')
})

test('setelah ply 24: material tinggi = menengah, <= 13 = akhir', () => {
  expect(phaseOf(MIDDLE, 25)).toBe('middle')
  expect(phaseOf(ENDING, 25)).toBe('end')
})
