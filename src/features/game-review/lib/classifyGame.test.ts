import { describe, expect, it } from 'vitest'
import type { PositionEval } from '@/shared/types/chess'
import { classifyGame, type MoveInfo } from './classifyGame'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const SAC_BEFORE = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
const SAC_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 1 1'
const TRADE_BEFORE = '4k3/8/1p6/r7/8/8/8/R3K3 w - - 0 1'
const TRADE_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 0 1'

/** Evaluasi (sudut pandang putih) dengan garis terbaik `pv`, dan garis kedua opsional. */
const ev = (cp: number, pv: string[] = [], second?: number): PositionEval => ({
  fen: START,
  lines: [{ eval: { cp }, pv }, ...(second === undefined ? [] : [{ eval: { cp: second }, pv: [] }])],
})

const mi = (ply: number, o: Partial<MoveInfo> = {}): MoveInfo => ({
  ply, san: 'x', uci: 'a2a3', color: ply % 2 === 1 ? 'w' : 'b',
  fenBefore: START, fenAfter: START, legalCount: 20,
  captureSquare: null, isMate: false, isBook: false, ...o,
})

/** Satu langkah putih yang dimainkan `a2a3` ketika engine menyarankan `e2e4`. */
const oneMove = (afterCp: number) => classifyGame([mi(1)], [ev(0, ['e2e4']), ev(afterCp)]).moves[0].label

describe('label dasar lewat classifyGame', () => {
  it('langkah = saran engine -> best', () => {
    expect(classifyGame([mi(1)], [ev(0, ['a2a3']), ev(0)]).moves[0].label).toBe('best')
  })
  it.each([
    [-10, 'excellent'], [-40, 'good'], [-80, 'inaccuracy'], [-150, 'mistake'], [-400, 'blunder'],
  ])('setelah cp %s -> %s', (cp, label) => expect(oneMove(cp)).toBe(label))

  it('eval mate ke mate (menang jadi kalah) = blunder', () => {
    const before: PositionEval = { fen: START, lines: [{ eval: { mate: 3 }, pv: ['e2e4'] }] }
    const after: PositionEval = { fen: START, lines: [{ eval: { mate: -2 }, pv: [] }] }
    expect(classifyGame([mi(1)], [before, after]).moves[0].label).toBe('blunder')
  })
  it('mengisi best dan eval', () => {
    const m = classifyGame([mi(1)], [ev(0, ['e2e4']), ev(-10)]).moves[0]
    expect(m.best).toBe('e2e4')
    expect(m.eval).toEqual({ cp: -10 })
  })
  it('jumlah evals salah -> melempar', () => {
    expect(() => classifyGame([mi(1)], [ev(0)])).toThrow()
  })
})

describe('kasus tepi', () => {
  it('satu langkah legal -> best walau eval jatuh', () => {
    expect(classifyGame([mi(1, { legalCount: 1 })], [ev(0, ['e2e4']), ev(-500)]).moves[0].label).toBe('best')
  })
  it('langkah mat -> best', () => {
    const after: PositionEval = { fen: START, lines: [{ eval: { mate: 1 }, pv: [] }] }
    expect(classifyGame([mi(1, { isMate: true })], [ev(0, ['e2e4']), after]).moves[0].label).toBe('best')
  })
})

describe('Book', () => {
  it('hanya kontinu dari awal, dan tidak dihitung dalam akurasi', () => {
    const infos = [mi(1, { isBook: true }), mi(2, { isBook: false }), mi(3, { isBook: true })]
    const evals = [ev(0, ['a2a3']), ev(0, ['a2a3']), ev(0, ['a2a3']), ev(0)]
    const r = classifyGame(infos, evals)
    expect(r.moves.map((m) => m.label)).toEqual(['book', 'best', 'best'])
  })
  it('semua book -> akurasi null', () => {
    const r = classifyGame([mi(1, { isBook: true })], [ev(0), ev(0)])
    expect(r.accuracy.white).toBeNull()
  })
})

describe('Great', () => {
  it('langkah terbaik dan satu-satunya yang bagus -> great', () => {
    const r = classifyGame([mi(1)], [ev(100, ['a2a3'], -100), ev(100)])
    expect(r.moves[0].label).toBe('great')
  })
  it('selisih pv1-pv2 kecil -> tetap best', () => {
    const r = classifyGame([mi(1)], [ev(100, ['a2a3'], 80), ev(100)])
    expect(r.moves[0].label).toBe('best')
  })
  it('tanpa garis kedua -> tidak great', () => {
    const r = classifyGame([mi(1)], [ev(100, ['a2a3']), ev(100)])
    expect(r.moves[0].label).toBe('best')
  })
  it('recapture di petak yang sama -> bukan great', () => {
    const infos = [mi(1, { captureSquare: 'e5' }), mi(2, { uci: 'a7a6', captureSquare: 'e5' })]
    const evals = [ev(0, ['a2a3']), ev(0, ['a7a6'], 200), ev(0)]
    expect(classifyGame(infos, evals).moves[1].label).toBe('best')
  })
  it('bukan recapture -> great', () => {
    const infos = [mi(1, { captureSquare: 'e5' }), mi(2, { uci: 'a7a6', captureSquare: 'd4' })]
    const evals = [ev(0, ['a2a3']), ev(0, ['a7a6'], 200), ev(0)]
    expect(classifyGame(infos, evals).moves[1].label).toBe('great')
  })
})

describe('Brilliant', () => {
  const sac = (beforeCp: number, afterCp: number, fenBefore = SAC_BEFORE, fenAfter = SAC_AFTER) =>
    classifyGame(
      [mi(1, { uci: 'a1a5', fenBefore, fenAfter })],
      [ev(beforeCp, ['a1a5']), ev(afterCp, ['b6a5', 'e1e2'])],
    ).moves[0].label

  it('pengorbanan, hampir terbaik, posisi seimbang -> brilliant', () => {
    expect(sac(20, 0)).toBe('brilliant')
  })
  it('sudah menang telak sebelum langkah -> bukan brilliant', () => {
    expect(sac(1000, 1000)).toBe('best')
  })
  it('posisi setelah pengorbanan lebih buruk dari seimbang -> bukan brilliant', () => {
    expect(sac(-100, -100)).toBe('best') // winAfter ≈ 41 < 45
  })
  it('tanpa pengorbanan material -> bukan brilliant', () => {
    expect(sac(20, 0, TRADE_BEFORE, TRADE_AFTER)).toBe('best')
  })
})

describe('Miss', () => {
  // ply 1: putih blunder. ply 2: hitam punya keunggulan besar tetapi bermain kurang akurat.
  const run = (ply1AfterCp: number, ply2AfterCp: number, ply1Best = false) =>
    classifyGame(
      [mi(1), mi(2, { uci: 'a7a6' })],
      [ev(0, [ply1Best ? 'a2a3' : 'e2e4']), ev(ply1AfterCp, ['e7e5']), ev(ply2AfterCp)],
    ).moves[1].label

  it('inaccuracy setelah blunder lawan dengan keunggulan -> miss', () => {
    expect(run(-400, -250)).toBe('miss')
  })
  it('tanpa kesalahan lawan sebelumnya -> tetap inaccuracy', () => {
    // putih memainkan langkah terbaik, hitam punya posisi seimbang lalu inaccuracy
    const r = classifyGame(
      [mi(1), mi(2, { uci: 'a7a6' })],
      [ev(0, ['a2a3']), ev(0, ['e7e5']), ev(80)],
    )
    expect(r.moves[1].label).toBe('inaccuracy')
  })
  it('blunder tidak diganti miss', () => {
    expect(run(-400, 0)).toBe('blunder')
  })
})

describe('akurasi', () => {
  it('semua langkah terbaik = 100', () => {
    const r = classifyGame([mi(1), mi(2, { uci: 'a7a6' })], [ev(0, ['a2a3']), ev(0, ['a7a6']), ev(0)])
    expect(r.accuracy).toEqual({ white: 100, black: 100 })
  })
})
