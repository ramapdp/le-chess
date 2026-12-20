import { describe, expect, it } from 'vitest'
import { formatClock, timeLabel, timeoutEnd } from './clock'

describe('jam', () => {
  it('memformat waktu dan label', () => {
    expect(formatClock(600_000)).toBe('10:00')
    expect(formatClock(59_001)).toBe('1:00')
    expect(formatClock(9_950)).toBe('0:09.9')
    expect(formatClock(0)).toBe('0:00.0')
    expect(timeLabel({ min: 3, inc: 2 })).toBe('3 + 2')
    expect(timeLabel({ min: 5, inc: 0 })).toBe('5 min')
  })

  it('waktu habis: kalah, menang, atau remis bila lawan tinggal raja', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    expect(timeoutEnd(fen, 'b', 'w').result).toBe('menang')
    expect(timeoutEnd(fen, 'b', 'b').result).toBe('kalah')
    expect(timeoutEnd(fen, 'w', 'w').result).toBe('remis')
  })
})
