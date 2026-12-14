import { describe, expect, it } from 'vitest'
import { abortError, type Engine } from '@/shared/engine/engine'
import type { PositionEval } from '@/shared/types/chess'
import { deviationFrom, evaluateDeviation } from './evaluate'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
// 1. f3 e5 2. g4, hitam bisa memberi skakmat dengan Qh4#.
const BEFORE_MATE = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'

const pe = (cp: number, pv: string[] = []): PositionEval => ({ fen: 'x', lines: [{ eval: { cp }, pv }] }) as PositionEval

function scripted(...results: (PositionEval | Error)[]): Engine & { calls: { fen: string; depth: number; multiPv: number }[] } {
  const calls: { fen: string; depth: number; multiPv: number }[] = []
  return {
    calls,
    analyze: async (o) => {
      calls.push({ fen: o.fen, depth: o.depth, multiPv: o.multiPv })
      const r = results.shift()!
      if (r instanceof Error) throw r
      return r
    },
    stop: () => {},
    dispose: () => {},
  } as Engine & { calls: { fen: string; depth: number; multiPv: number }[] }
}

describe('evaluateDeviation', () => {
  it.each([
    [10, 'excellent'],
    [-10, 'good'],
    [-60, 'inaccuracy'],
    [-120, 'mistake'],
    [-400, 'blunder'],
  ] as const)('eval sesudah %i cp -> label %s', async (after, label) => {
    const engine = scripted(pe(30, ['e2e4']), pe(after))
    const r = await evaluateDeviation(engine, START, 'h2h4')
    expect(r).toMatchObject({ label, best: 'e4', isBest: false })
    expect(r!.loss).toBeGreaterThan(0)
  })

  it('memakai depth minimum, multiPv 1, dan menganalisis posisi sebelum lalu sesudah langkah', async () => {
    const engine = scripted(pe(30, ['e2e4']), pe(-120))
    await evaluateDeviation(engine, START, 'h2h4')
    expect(engine.calls).toHaveLength(2)
    expect(engine.calls[0]).toEqual({ fen: START, depth: 12, multiPv: 1 })
    expect(engine.calls[1].fen.split(' ')[1]).toBe('b')
    expect(engine.calls[1].multiPv).toBe(1)
  })

  it('langkah terbaik engine: label best, isBest true, kehilangan hampir nol', async () => {
    const r = await evaluateDeviation(scripted(pe(30, ['h2h4']), pe(30)), START, 'h2h4')
    expect(r).toMatchObject({ label: 'best', best: 'h4', isBest: true })
    expect(r!.loss).toBeLessThan(0.5)
  })

  it('pv kosong: langkah dianggap terbaik', async () => {
    const r = await evaluateDeviation(scripted(pe(30), pe(30)), START, 'h2h4')
    expect(r).toMatchObject({ label: 'best', isBest: true })
  })

  it('hitam yang melangkah: kerugian dihitung dari sudut pandang hitam', async () => {
    const r = await evaluateDeviation(scripted(pe(30, ['e7e5']), pe(150)), AFTER_E4, 'h7h5')
    expect(r).toMatchObject({ label: 'mistake', best: 'e5', isBest: false })
    expect(r!.loss).toBeGreaterThan(10)
    expect(r!.loss).toBeLessThanOrEqual(20)
  })

  it('langkah yang memberi skakmat: posisi akhir tidak dikirim ke engine', async () => {
    const engine = scripted(pe(-300, ['d8h4']))
    const r = await evaluateDeviation(engine, BEFORE_MATE, 'd8h4')
    expect(engine.calls).toHaveLength(1)
    expect(r).toMatchObject({ label: 'best', best: 'Qh4#', isBest: true })
    expect(r!.loss).toBe(0)
  })

  it('galat engine biasa -> null; AbortError diteruskan', async () => {
    expect(await evaluateDeviation(scripted(new Error('boom')), START, 'h2h4')).toBeNull()
    await expect(evaluateDeviation(scripted(abortError()), START, 'h2h4')).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('deviationFrom', () => {
  it('sama dengan evaluateDeviation untuk masukan yang sama', async () => {
    const viaEngine = await evaluateDeviation(scripted(pe(30, ['e2e4']), pe(-60)), START, 'h2h4')
    expect(deviationFrom(pe(30, ['e2e4']), pe(-60), START, 'h2h4')).toEqual(viaEngine)
  })
  it('after null untuk skakmat: eval mate bagi pemain yang melangkah', () => {
    // hitam memberi mat dengan Qh4#; langkah terbaik menurut `before` adalah yang lain, tetapi kerugiannya 0
    const d = deviationFrom(pe(0, ['h7h6']), null, BEFORE_MATE, 'd8h4')
    expect(d).toMatchObject({ label: 'excellent', isBest: false, best: 'h6' })
    expect(d.loss).toBe(0)
  })
  it('after null untuk remis (pat): eval 0, kerugian besar dari posisi menang', () => {
    // Qg6 menghasilkan pat; sebelumnya putih menang (+900)
    const d = deviationFrom(pe(900, ['g1g2']), null, '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'g1g6')
    expect(d.label).toBe('blunder')
  })
  it('after null padahal game belum berakhir: melempar', () => {
    expect(() => deviationFrom(pe(0, ['e2e4']), null, START, 'e2e4')).toThrow()
  })
})
