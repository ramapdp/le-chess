import { describe, expect, it } from 'vitest'
import { clockAt, parsePlayers } from './players'

const pgn = `[White "Dodo"]\n[Black "Cupid-Kun"]\n[WhiteElo "199"]\n[BlackElo "216"]\n[TimeControl "180+2"]\n\n1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:02:59.5]} 2. Nf3 {[%clk 0:02:55]} 2... Nc6 {[%clk 0:02:50]} *`

describe('parsePlayers', () => {
  const p = parsePlayers(pgn, ['cupid-kun'])
  it('membaca header dan sisi akun', () => {
    expect(p).toMatchObject({ whiteElo: '199', blackElo: '216', timeControl: '3+2', increment: 2, mine: 'black' })
    expect(p.clocks).toEqual([180, 179.5, 175, 170])
  })
  it('jam per sisi', () => {
    expect(clockAt(p, 3, 'white')).toEqual({ left: 175, used: 7 })
    expect(clockAt(p, 3, 'black')).toEqual({ left: 179.5, used: null })
    expect(clockAt(p, 0, 'white')).toBeNull()
  })
})
