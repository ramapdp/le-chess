import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { DRILLS } from './drills'

describe('DRILLS', () => {
  it('id unik', () => expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length))
  it.each(DRILLS)('$id: FEN sah, belum berakhir, dan giliran sisi pengguna', (d) => {
    const g = new Chess(d.fen)
    expect(g.isGameOver()).toBe(false)
    expect(g.turn()).toBe(d.color)
  })
})
