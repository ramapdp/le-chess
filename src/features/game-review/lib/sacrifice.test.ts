import { describe, expect, it } from 'vitest'
import { isSacrifice, materialBalance } from './sacrifice'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

// Putih: Ra1, Ke1. Hitam: Ke8, pion b6. Putih memainkan Ra5?? lalu bxa5.
const SAC_BEFORE = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
const SAC_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 1 1'

// Putih: Ra1, Ke1. Hitam: Ke8, benteng a5, pion b6. Putih Rxa5, bxa5: pertukaran seimbang.
const TRADE_BEFORE = '4k3/8/1p6/r7/8/8/8/R3K3 w - - 0 1'
const TRADE_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 0 1'

describe('materialBalance', () => {
  it('posisi awal seimbang', () => {
    expect(materialBalance(START, 'w')).toBe(0)
    expect(materialBalance(START, 'b')).toBe(0)
  })
  it('benteng vs pion', () => {
    expect(materialBalance(SAC_BEFORE, 'w')).toBe(4)
    expect(materialBalance(SAC_BEFORE, 'b')).toBe(-4)
  })
})

describe('isSacrifice', () => {
  it('benteng dikorbankan tanpa kompensasi = pengorbanan', () => {
    expect(
      isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['b6a5', 'e1e2'], color: 'w' }),
    ).toBe(true)
  })
  it('pertukaran seimbang bukan pengorbanan', () => {
    expect(
      isSacrifice({ fenBefore: TRADE_BEFORE, fenAfter: TRADE_AFTER, pv: ['b6a5', 'e1e2'], color: 'w' }),
    ).toBe(false)
  })
  it('pv terlalu pendek bukan pengorbanan', () => {
    expect(isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['b6a5'], color: 'w' })).toBe(false)
    expect(isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: [], color: 'w' })).toBe(false)
  })
  it('pv ganjil dipotong satu ply di akhir', () => {
    expect(
      isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['b6a5', 'e1e2', 'e8e7'], color: 'w' }),
    ).toBe(true)
  })
  it('langkah ilegal di pv = bukan pengorbanan, tidak melempar', () => {
    expect(
      isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['a1a8', 'e1e2'], color: 'w' }),
    ).toBe(false)
  })
})
