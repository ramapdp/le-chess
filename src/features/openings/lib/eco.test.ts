import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Chess } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EcoData } from './buildEco'
import { createEco } from './eco'

const data = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../../public/eco.json', import.meta.url)), 'utf8'),
) as EcoData
const eco = createEco(data)

/** "e4 e5 Nf3" -> ['e2e4', 'e7e5', 'g1f3'] */
const uci = (line: string) => {
  const c = new Chess()
  return line.split(' ').map((s) => {
    const m = c.move(s)
    return m.from + m.to + (m.promotion ?? '')
  })
}
const epdAfter = (line: string) => {
  const c = new Chess()
  for (const s of line.split(' ')) c.move(s)
  return c.fen().split(' ').slice(0, 4).join(' ')
}
const START = new Chess().fen().split(' ').slice(0, 4).join(' ')

describe('identify', () => {
  it('mengenali bukaan terkenal; seluruh game masih teori -> leftTheoryPly null', () => {
    expect(eco.identify(uci('e4 e5 Nf3 Nc6 Bb5'))).toEqual({
      opening: { eco: 'C60', name: 'Ruy Lopez' },
      leftTheoryPly: null,
    })
    expect(eco.identify(uci('e4 c5')).opening).toEqual({ eco: 'B20', name: 'Sicilian Defense' })
  })

  it('mengambil nama terdalam sepanjang jalur', () => {
    const line = 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7'
    expect(eco.identify(uci(line))).toEqual({
      opening: { eco: 'C95', name: 'Ruy Lopez: Closed, Breyer Defense, Zaitsev Hybrid' },
      leftTheoryPly: null,
    })
  })

  it('transposisi: urutan langkah berbeda, posisi sama, bukaan sama', () => {
    const a = eco.identify(uci('d4 Nf6 c4 e6 Nc3 Bb4'))
    const b = eco.identify(uci('c4 e6 Nc3 Nf6 d4 Bb4'))
    expect(a.opening).toEqual({ eco: 'E20', name: 'Nimzo-Indian Defense' })
    expect(b).toEqual(a)
  })

  it('keluar teori di ply tertentu (game Opera: Bxf3 di ply 8)', () => {
    const line = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6'
    expect(eco.identify(uci(line))).toEqual({
      opening: { eco: 'C41', name: 'Philidor Defense' },
      leftTheoryPly: 8,
    })
  })

  it('nama tidak berubah setelah keluar teori', () => {
    const line = 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Qe2 b5 Bb3 d6 c3 O-O a4 Bb7 d3 Na5'
    const r = eco.identify(uci(line))
    expect(r.leftTheoryPly).toBe(15)
    expect(r.opening).toEqual({ eco: 'C86', name: 'Ruy Lopez: Closed, Worrall Attack, Delayed Castling Line' })
  })

  it('keluar teori tepat setelah ply 1 yang bernama', () => {
    expect(eco.identify(uci('Nh3 h5'))).toEqual({
      opening: { eco: 'A00', name: 'Amar Opening' },
      leftTheoryPly: 2,
    })
  })

  it('tanpa langkah -> tanpa bukaan, tanpa titik keluar', () => {
    expect(eco.identify([])).toEqual({ opening: null, leftTheoryPly: null })
  })
})

describe('isBookPosition, openingAt, nextMoves', () => {
  it('posisi awal adalah teori dan punya 20 langkah lanjutan', () => {
    expect(eco.isBookPosition(START)).toBe(true)
    expect(eco.openingAt(START)).toBeNull()
    expect(eco.nextMoves(START)).toHaveLength(20)
  })

  it('posisi bernama: openingAt memberi nama, nextMoves memberi lanjutan', () => {
    const afterE4 = epdAfter('e4')
    expect(eco.openingAt(afterE4)).toEqual({ eco: 'B00', name: "King's Pawn Game" })
    expect(eco.nextMoves(afterE4)).toContain('e7e5')
    expect(eco.nextMoves(afterE4)).toHaveLength(19)
  })

  it('posisi di ujung baris ECO: masih teori tetapi tanpa lanjutan', () => {
    const afterC3 = epdAfter('c3') // Saragossa Opening, tidak ada lanjutan di data
    expect(eco.isBookPosition(afterC3)).toBe(true)
    expect(eco.nextMoves(afterC3)).toEqual([])
  })

  it('posisi di luar data: bukan teori, tanpa nama, tanpa lanjutan', () => {
    const outside = epdAfter('Nh3 h5')
    expect(eco.isBookPosition(outside)).toBe(false)
    expect(eco.openingAt(outside)).toBeNull()
    expect(eco.nextMoves(outside)).toEqual([])
  })
})

describe('loadEco', () => {
  const small: EcoData = { version: 1, positions: { x: null }, next: {} }
  const ok = () => ({ ok: true, status: 200, json: async () => small })

  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('memuat sekali per sesi: pemanggilan kedua memakai promise yang sama', async () => {
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEco } = await import('./eco')
    const a = loadEco()
    const b = loadEco()
    expect(a).toBe(b)
    await a
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/eco.json')
  })

  it('kegagalan tidak disimpan: pemanggilan berikutnya mencoba lagi', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEco } = await import('./eco')
    await expect(loadEco()).rejects.toThrowError('offline')
    const eco2 = await loadEco()
    expect(eco2.isBookPosition('x')).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('respons non-OK dianggap gagal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })))
    const { loadEco } = await import('./eco')
    await expect(loadEco()).rejects.toThrowError(/404/)
  })
})
