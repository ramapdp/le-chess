import { describe, expect, it } from 'vitest'
import { clampDepth, defaultDepth, CONFIG } from './config'

describe('clampDepth', () => {
  it('menaikkan depth rendah ke minimum', () => expect(clampDepth(10)).toBe(CONFIG.depth.min))
  it('memotong depth tinggi ke maksimum', () => expect(clampDepth(99)).toBe(CONFIG.depth.max))
  it('membiarkan nilai di dalam rentang', () => expect(clampDepth(14)).toBe(14))
  it('membulatkan pecahan', () => expect(clampDepth(13.6)).toBe(14))
  it('NaN jatuh ke minimum', () => expect(clampDepth(NaN)).toBe(CONFIG.depth.min))
  it('depth bawaan selalu lolos clamp', () => {
    expect(clampDepth(defaultDepth(true))).toBe(defaultDepth(true))
    expect(clampDepth(defaultDepth(false))).toBe(defaultDepth(false))
  })
})
