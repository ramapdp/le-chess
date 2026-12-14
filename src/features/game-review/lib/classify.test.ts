import { describe, expect, it } from 'vitest'
import { baseLabel, moveAccuracy, moveLoss, moverWin, playerAccuracy, winPct } from './classify'

describe('winPct', () => {
  it('cp 0 = 50', () => expect(winPct({ cp: 0 })).toBeCloseTo(50, 5))
  it('cp 100 ≈ 59.1', () => expect(winPct({ cp: 100 })).toBeCloseTo(59.1, 1))
  it('cp besar mendekati 100', () => expect(winPct({ cp: 3000 })).toBeGreaterThan(99.9))
  it('simetris', () => {
    expect(winPct({ cp: 250 }) + winPct({ cp: -250 })).toBeCloseTo(100, 8)
  })
  it('mate memberi 100 atau 0', () => {
    expect(winPct({ mate: 3 })).toBe(100)
    expect(winPct({ mate: -2 })).toBe(0)
  })
})

describe('moverWin / moveLoss', () => {
  it('hitam memakai 100 - win putih', () => {
    expect(moverWin({ cp: 100 }, 'b')).toBeCloseTo(40.9, 1)
  })
  it('perspektif putih dan hitam memberi loss sama', () => {
    const w = moveLoss({ cp: 0 }, { cp: -150 }, 'w')
    const b = moveLoss({ cp: 0 }, { cp: 150 }, 'b')
    expect(w).toBeCloseTo(b, 8)
    expect(w).toBeGreaterThan(10)
  })
  it('loss tidak pernah negatif', () => {
    expect(moveLoss({ cp: 0 }, { cp: 200 }, 'w')).toBe(0)
  })
  it('dari menang ke kalah (mate ke mate) = loss besar', () => {
    expect(moveLoss({ mate: 3 }, { mate: -2 }, 'w')).toBe(100)
  })
})

describe('baseLabel', () => {
  it('best menang atas loss', () => expect(baseLabel(50, true)).toBe('best'))
  it.each([
    [0, 'excellent'], [2, 'excellent'], [2.01, 'good'], [5, 'good'],
    [5.01, 'inaccuracy'], [10, 'inaccuracy'], [10.01, 'mistake'],
    [20, 'mistake'], [20.01, 'blunder'],
  ])('loss %s -> %s', (loss, label) => expect(baseLabel(loss, false)).toBe(label))
})

describe('akurasi', () => {
  it('loss 0 ≈ 100', () => expect(moveAccuracy(0)).toBeCloseTo(99.9999, 2))
  it('turun monoton', () => {
    expect(moveAccuracy(5)).toBeLessThan(moveAccuracy(1))
    expect(moveAccuracy(30)).toBeLessThan(moveAccuracy(5))
  })
  it('tidak negatif', () => expect(moveAccuracy(100)).toBe(0))
  it('kosong = null', () => expect(playerAccuracy([])).toBeNull())
  it('semua sempurna = 100', () => expect(playerAccuracy([100, 100, 100])).toBe(100))
  it('outlier menurunkan skor lebih dari rata-rata aritmetika', () => {
    const accs = [100, 100, 100, 100, 5]
    const arith = accs.reduce((s, x) => s + x, 0) / accs.length
    expect(playerAccuracy(accs)!).toBeLessThan(arith)
  })
})
