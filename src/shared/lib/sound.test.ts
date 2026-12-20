import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { DEFAULTS, parseSettings } from './settings'
import { soundEvent } from './sound'

const after = (fen: string, san: string) => {
  const c = new Chess(fen)
  const m = c.move(san)
  return soundEvent(fen, c.fen(), m.from + m.to + (m.promotion ?? ''), 'white')
}

describe('soundEvent', () => {
  const start = new Chess().fen()
  it('membedakan langkahmu dan langkah lawan', () => {
    expect(after(start, 'e4')).toBe('move')
    expect(after('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'e5')).toBe('opponent')
  })
  it('mengenali makan, skak, rokade, dan promosi', () => {
    expect(after('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'exd5')).toBe('capture')
    expect(after('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'Ra8+')).toBe('check')
    expect(after('4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'O-O')).toBe('castle')
    expect(after('8/P7/8/8/8/4k3/8/4K3 w - - 0 1', 'a8=N')).toBe('promote')
  })
})

describe('parseSettings', () => {
  it('kembali ke bawaan bila rusak atau tidak dikenal', () => {
    expect(parseSettings('{rusak')).toEqual(DEFAULTS)
    expect(parseSettings(null)).toEqual(DEFAULTS)
    expect(parseSettings('{"board":"toString","volume":9,"sounds":{"move":"x","check":"kaca"}}'))
      .toEqual({ ...DEFAULTS, sounds: { ...DEFAULTS.sounds, check: 'kaca' } })
    expect(parseSettings('{"pieces":"merida"}').pieces).toBe('merida')
  })
})
