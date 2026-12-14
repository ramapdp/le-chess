import { describe, expect, it } from 'vitest'
import { parseInfo, sideToMove } from './uci'

const LINE = 'info depth 12 seldepth 18 multipv 1 score cp 34 nodes 1000 nps 50000 time 20 pv e2e4 e7e5 g1f3'

describe('sideToMove', () => {
  it('membaca giliran dari FEN', () => {
    expect(sideToMove('8/8/8/8/8/8/8/K6k w - - 0 1')).toBe('w')
    expect(sideToMove('8/8/8/8/8/8/8/K6k b - - 0 1')).toBe('b')
  })
})

describe('parseInfo', () => {
  it('putih jalan: skor apa adanya', () => {
    expect(parseInfo(LINE, 'w')).toEqual({ multipv: 1, depth: 12, eval: { cp: 34 }, pv: ['e2e4', 'e7e5', 'g1f3'] })
  })
  it('hitam jalan: skor dibalik ke sudut pandang putih', () => {
    expect(parseInfo(LINE, 'b')!.eval).toEqual({ cp: -34 })
  })
  it('mate dibalik juga', () => {
    const l = 'info depth 10 multipv 1 score mate 3 pv d1h5'
    expect(parseInfo(l, 'w')!.eval).toEqual({ mate: 3 })
    expect(parseInfo(l, 'b')!.eval).toEqual({ mate: -3 })
  })
  it('skor 0 tidak menjadi -0', () => {
    expect(parseInfo('info depth 5 score cp 0 pv e2e4', 'b')!.eval).toEqual({ cp: 0 })
  })
  it('multipv default 1, dan promosi terbaca', () => {
    const r = parseInfo('info depth 5 score cp 10 pv a7a8q b1c3', 'w')!
    expect(r.multipv).toBe(1)
    expect(r.pv).toEqual(['a7a8q', 'b1c3'])
  })
  it('multipv 2', () => {
    expect(parseInfo(LINE.replace('multipv 1', 'multipv 2'), 'w')!.multipv).toBe(2)
  })
  it('mengabaikan lowerbound/upperbound, info string, dan baris tanpa pv', () => {
    expect(parseInfo(LINE.replace('score cp 34', 'score cp 34 lowerbound'), 'w')).toBeNull()
    expect(parseInfo('info string NNUE evaluation using nn.nnue', 'w')).toBeNull()
    expect(parseInfo('info depth 3 currmove e2e4 currmovenumber 1', 'w')).toBeNull()
    expect(parseInfo('bestmove e2e4', 'w')).toBeNull()
  })
})
