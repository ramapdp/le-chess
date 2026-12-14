import { describe, expect, it } from 'vitest'
import { parseLines } from '@/features/opening-trainer/lib/lines'
import type { Digest } from './digest'
import { buildReport, findExitLine } from './weakness'

const phases = (o: number[] = [0, 0], m: number[] = [0, 0], e: number[] = [0, 0]) => ({
  opening: { moves: o[0], errors: o[1] },
  middle: { moves: m[0], errors: m[1] },
  end: { moves: e[0], errors: e[1] },
})
let n = 0
const dg = (over: Partial<Digest> = {}): Digest => ({
  key: `k${n++}`, playedAt: n, color: 'w', result: 'win', opening: null, accuracy: 80, phases: phases(), exit: null, ...over,
})

describe('buildReport', () => {
  it('kurang dari 5 game: tidak ada klaim, hanya butuh berapa lagi', () => {
    const r = buildReport([dg(), dg(), dg()])
    expect(r).toMatchObject({ games: 3, need: 2, weaknesses: [] })
  })

  it('menandai fase dengan tingkat kesalahan >= 1,5x rata-rata dan cukup langkah', () => {
    const ds = Array.from({ length: 6 }, () => dg({ phases: phases([20, 1], [20, 6], [5, 0]) }))
    const r = buildReport(ds)
    expect(r.need).toBe(0)
    expect(r.weaknesses).toHaveLength(1)
    const w = r.weaknesses[0]
    expect(w).toMatchObject({ kind: 'phase', phase: 'middle', moves: 120 })
    expect(w.impact).toBeCloseTo((0.3 - 42 / 270) * 120, 5)
  })

  it('fase dengan kurang dari 40 langkah tidak ditandai', () => {
    const ds = Array.from({ length: 6 }, () => dg({ phases: phases([2, 0], [5, 4], [2, 0]) }))
    expect(buildReport(ds).weaknesses).toEqual([])
  })

  it('menandai opening dengan skor rendah dan menyertakan titik keluar teori terbanyak', () => {
    const sic = { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation' }
    const exit = { ply: 5, san: ['e4', 'c5', 'Nf3', 'd6'] }
    const ds = [
      dg({ color: 'b', result: 'loss', opening: sic, exit }),
      dg({ color: 'b', result: 'loss', opening: sic, exit }),
      dg({ color: 'b', result: 'loss', opening: sic }),
      dg({ opening: { eco: 'C50', name: 'Italian Game' } }),
      dg({ opening: { eco: 'C50', name: 'Italian Game' } }),
      dg({ opening: { eco: 'C50', name: 'Italian Game' } }),
    ]
    const r = buildReport(ds)
    expect(r.weaknesses).toHaveLength(1)
    expect(r.weaknesses[0]).toMatchObject({
      kind: 'opening', family: 'Sicilian Defense', color: 'b', games: 3, score: 0, exitPly: 5, exitSan: exit.san,
    })
  })

  it('opening dengan kurang dari 3 game tidak ditandai', () => {
    const sic = { eco: 'B90', name: 'Sicilian Defense' }
    const ds = [
      dg({ color: 'b', result: 'loss', opening: sic }), dg({ color: 'b', result: 'loss', opening: sic }),
      dg(), dg(), dg(),
    ]
    expect(buildReport(ds).weaknesses).toEqual([])
  })

  it('sisi yang berbeda pada keluarga yang sama dihitung terpisah', () => {
    const sic = { eco: 'B90', name: 'Sicilian Defense' }
    const ds = [
      dg({ color: 'b', result: 'loss', opening: sic }), dg({ color: 'b', result: 'loss', opening: sic }),
      dg({ color: 'w', result: 'loss', opening: sic }), dg(), dg(),
    ]
    expect(buildReport(ds).weaknesses).toEqual([])
  })

  it('maksimal 5 temuan', () => {
    const ds = Array.from({ length: 7 }, (_, f) =>
      Array.from({ length: 3 }, () => dg({ result: 'loss', opening: { eco: 'A00', name: `Family ${f}` } })),
    ).flat()
    expect(buildReport(ds).weaknesses).toHaveLength(5)
  })

  it('ringkasan: rata-rata akurasi dan tren butuh 20 game', () => {
    const old = Array.from({ length: 10 }, (_, i) => dg({ playedAt: i, accuracy: 70 }))
    const recent = Array.from({ length: 10 }, (_, i) => dg({ playedAt: 100 + i, accuracy: 80 }))
    expect(buildReport([...old, ...recent])).toMatchObject({ games: 20, accuracy: 75, trend: 10 })
    expect(buildReport(recent).trend).toBeNull()
  })
})

describe('findExitLine', () => {
  const lines = parseLines({
    version: 1,
    lines: [
      ['C60', 'Ruy Lopez', '1. e4 e5 2. Nf3 Nc6 3. Bb5'],
      ['C44', "King's Knight Opening", '1. e4 e5 2. Nf3'],
      ['B20', 'Sicilian Defense', '1. e4 c5'],
    ],
  })
  it('jalur terpendek yang diawali langkah buku dan lebih panjang darinya', () => {
    expect(findExitLine(lines, ['e4', 'e5'])?.name).toBe("King's Knight Opening")
    expect(findExitLine(lines, ['e4', 'e5', 'Nf3', 'Nc6'])?.name).toBe('Ruy Lopez')
  })
  it('null bila tidak ada jalur lanjutan atau langkah buku kosong', () => {
    expect(findExitLine(lines, ['d4'])).toBeNull()
    expect(findExitLine(lines, ['e4', 'c5'])).toBeNull()
    expect(findExitLine(lines, [])).toBeNull()
  })
})
