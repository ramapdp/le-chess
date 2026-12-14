import { describe, expect, it } from 'vitest'
import { playMove, terminalEval, uciToSan } from './variation'

const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('variation', () => {
  it('playMove: legal dan ilegal', () => {
    expect(playMove(start, 'e2e4')).toMatchObject({ uci: 'e2e4', san: 'e4' })
    expect(playMove(start, 'e2e5')).toBeNull()
  })
  it('promosi ke ratu', () => {
    expect(playMove('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a7a8')).toMatchObject({ uci: 'a7a8q', san: 'a8=Q' })
  })
  it('terminalEval: mat, remis, berjalan', () => {
    expect(terminalEval('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')?.lines[0].eval).toEqual({ mate: -1 })
    expect(terminalEval('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')?.lines[0].eval).toEqual({ cp: 0 })
    expect(terminalEval(start)).toBeNull()
  })
  it('uciToSan', () => expect(uciToSan(start, 'g1f3')).toBe('Nf3'))
})
