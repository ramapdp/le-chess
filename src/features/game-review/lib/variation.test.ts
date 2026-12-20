import { describe, expect, it } from 'vitest'
import { playMove, rateVariation, terminalEval, uciToSan } from './variation'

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
  const ev = (fen: string, cp: number, pv = '', second?: number) => ({
    fen,
    lines: [{ eval: { cp }, pv: pv ? [pv] : [] }, ...(second === undefined ? [] : [{ eval: { cp: second }, pv: [] }])],
  })
  /** Game 0 ply (hanya evaluasi awal), lalu variasi `ucis`; `evs[i]` = argumen ev untuk posisi ke-i. */
  const rate = (ucis: string[], evs: [number, string?, number?][], isBook = () => false) => {
    const fens = [start]
    const moves = ucis.map((u) => { const m = playMove(fens[fens.length - 1], u)!; fens.push(m.fen); return m })
    const evals = fens.map((f, i) => evs[i] && ev(f, ...evs[i]))
    const varEvals = Object.fromEntries(evals.flatMap((e) => (e ? [[e.fen, e]] : [])))
    return rateVariation({ base: 0, fens, moves }, { fens: [start], evals: [evals[0]!], moves: [] }, varEvals, isBook).map((r) => r?.label)
  }
  it('rateVariation: terbaik, blunder, great, book, miss', () => {
    expect(rate(['f2f3'], [[30, 'e2e4'], [-400]])).toEqual(['blunder'])
    expect(rate(['e2e4'], [[30, 'e2e4'], [30]])).toEqual(['best'])
    expect(rate(['e2e4'], [[30, 'e2e4', -300], [30]])).toEqual(['great'])
    expect(rate(['e2e4'], [[30, 'e2e4'], [30]], () => true)).toEqual(['book'])
    expect(rate(['e2e4', 'e7e5'], [[0, 'd2d4'], [-300, 'd7d5'], [-200]])).toEqual(['blunder', 'miss'])
  })
  it('rateVariation: null sampai evaluasi sebelum dan sesudahnya ada', () => {
    expect(rate(['e2e4', 'e7e5'], [[0], undefined as never, [0]])).toEqual([undefined, undefined])
  })
  it('rateVariation: brilliant (gajah dikorbankan, posisi tetap unggul)', () => {
    const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5'
    const m = playMove(fen, 'c4f7')!
    const game = { fens: [fen], evals: [ev(fen, 50, 'e1g1')], moves: [] }
    const after = { fen: m.fen, lines: [{ eval: { cp: 40 }, pv: ['e8f7', 'f3e5', 'c6e5', 'd2d4'] }] }
    expect(rateVariation({ base: 0, fens: [fen, m.fen], moves: [m] }, game, { [m.fen]: after }, () => false)[0]?.label).toBe('brilliant')
  })
})
