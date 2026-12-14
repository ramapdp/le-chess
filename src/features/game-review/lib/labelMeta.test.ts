import { describe, expect, it } from 'vitest'
import type { AnalyzedMove, MoveLabel } from '@/shared/types/chess'
import { formatEval, keyMoments, LABEL_META, labelCounts, LABEL_ORDER } from './labelMeta'

const mv = (ply: number, label: MoveLabel): AnalyzedMove => ({
  ply, san: 'x', uci: 'a2a3', eval: { cp: 0 }, best: 'a2a3', label,
})

describe('labelMeta', () => {
  it('semua 10 label punya simbol unik dan nama', () => {
    expect(LABEL_ORDER.length).toBe(10)
    const symbols = LABEL_ORDER.map((l) => LABEL_META[l].symbol)
    expect(new Set(symbols).size).toBe(10)
  })
  it('labelCounts memisahkan putih (ply ganjil) dan hitam', () => {
    const c = labelCounts([mv(1, 'best'), mv(2, 'blunder'), mv(3, 'best'), mv(4, 'good')])
    expect(c.white.best).toBe(2)
    expect(c.black.blunder).toBe(1)
    expect(c.black.good).toBe(1)
    expect(c.white.blunder).toBe(0)
  })
  it('keyMoments hanya blunder, mistake, miss', () => {
    const r = keyMoments([mv(1, 'best'), mv(2, 'blunder'), mv(3, 'miss'), mv(4, 'inaccuracy'), mv(5, 'mistake')])
    expect(r.map((m) => m.ply)).toEqual([2, 3, 5])
  })
  it('formatEval', () => {
    expect(formatEval({ cp: 34 })).toBe('+0.34')
    expect(formatEval({ cp: -120 })).toBe('-1.20')
    expect(formatEval({ cp: 0 })).toBe('0.00')
    expect(formatEval({ mate: 3 })).toBe('#3')
    expect(formatEval({ mate: -2 })).toBe('#-2')
  })
})
