import { describe, expect, it } from 'vitest'
import { botMove, randomChance } from './bot'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const engine = async () => 'engine'

describe('bot', () => {
  it('hanya melangkah asal di bawah 1320, makin sering saat ELO turun', () => {
    expect(randomChance(400)).toBeCloseTo(0.7)
    expect(randomChance(800)).toBeLessThan(randomChance(600))
    expect(randomChance(1320)).toBe(0)
    expect(randomChance(3000)).toBe(0)
  })

  it('memakai engine, atau langkah legal acak', async () => {
    expect(await botMove(START, 1500, engine, () => 0)).toBe('engine')
    expect(await botMove(START, 400, engine, () => 0.99)).toBe('engine')
    expect(await botMove(START, 400, engine, () => 0)).toMatch(/^[a-h][1-8][a-h][1-8]$/)
  })
})
