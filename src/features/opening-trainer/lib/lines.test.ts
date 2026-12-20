import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EcoLinesData } from '@/features/openings/lib/buildEco'
import {
  autoColor, extensions, familyOf, groupFamilies, lineToUci, parseLines, resolveColor, searchLines, userSteps,
  type EcoLine, tokens,
} from './lines'

const data = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../../public/eco-lines.json', import.meta.url)), 'utf8'),
) as EcoLinesData
const lines = parseLines(data)

describe('parseLines dan lineToUci', () => {
  it('memberi id = indeks dan menghitung ply tanpa nomor langkah', () => {
    const l = parseLines({ version: 1, lines: [['C60', 'Ruy Lopez', '1. e4 e5 2. Nf3 Nc6 3. Bb5']] })[0]
    expect(l).toEqual({ id: 0, eco: 'C60', name: 'Ruy Lopez', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5', plies: 5 })
  })
  it('lineToUci mengubah SAN menjadi UCI, termasuk roke', () => {
    expect(lineToUci('1. e4 e5 2. Nf3 Nc6 3. Bb5')).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'])
    expect(lineToUci('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O').at(-1)).toBe('e1g1')
  })
  it('data nyata: 3865 jalur, id berurutan', () => {
    expect(lines).toHaveLength(3865)
    expect(lines.every((l, i) => l.id === i && l.plies >= 1)).toBe(true)
  })
})

describe('keluarga', () => {
  it('familyOf: teks sebelum ":" pertama, atau seluruh nama', () => {
    expect(familyOf('Ruy Lopez: Closed, Breyer Defense')).toBe('Ruy Lopez')
    expect(familyOf('Polish Opening, with d5')).toBe('Polish Opening, with d5')
    expect(familyOf('Kádas Opening: Kádas Gambit')).toBe('Kádas Opening')
  })
  it('groupFamilies: terbanyak dulu, varian terpendek dulu', () => {
    const fams = groupFamilies(lines)
    expect(fams).toHaveLength(149)
    expect(fams[0].name).toBe('Sicilian Defense')
    expect(fams[0].lines).toHaveLength(400)
    expect(fams.every((f, i) => i === 0 || fams[i - 1].lines.length >= f.lines.length)).toBe(true)
    const ruy = fams.find((f) => f.name === 'Ruy Lopez')!
    expect(ruy.lines[0].name).toBe('Ruy Lopez')
    expect(ruy.lines.every((l, i) => i === 0 || ruy.lines[i - 1].plies <= l.plies)).toBe(true)
  })
})

describe('searchLines', () => {
  it('query kosong -> tidak ada hasil', () => {
    expect(searchLines(lines, '')).toEqual([])
    expect(searchLines(lines, '   ')).toEqual([])
  })
  it('tidak peka huruf besar-kecil dan diakritik', () => {
    const hits = searchLines(lines, 'kadas')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((l) => /k[aá]das/i.test(l.name))).toBe(true)
  })
  it('mencari kode ECO', () => {
    const hits = searchLines(lines, 'c60')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((l) => l.eco === 'C60')).toBe(true)
    expect(hits.some((l) => l.name === 'Ruy Lopez')).toBe(true)
  })
  it('tanpa kecocokan -> kosong', () => {
    expect(searchLines(lines, 'zzzzqq')).toEqual([])
  })
})

describe('warna', () => {
  it('autoColor: sisi yang memainkan langkah terakhir', () => {
    expect(autoColor(1)).toBe('w')
    expect(autoColor(2)).toBe('b')
    expect(autoColor(5)).toBe('w')
  })
  it('userSteps: jumlah langkah pengguna per warna', () => {
    expect(userSteps(5, 'w')).toBe(3)
    expect(userSteps(5, 'b')).toBe(2)
    expect(userSteps(1, 'b')).toBe(0)
    expect(userSteps(1, 'w')).toBe(1)
  })
  it('resolveColor: warna diminta bila memberi langkah, selain itu otomatis', () => {
    expect(resolveColor(5, 'b')).toBe('b')
    expect(resolveColor(1, 'b')).toBe('w')
    expect(resolveColor(4)).toBe('b')
    expect(resolveColor(3, undefined)).toBe('w')
  })
})

describe('loadEcoLines', () => {
  const small: EcoLinesData = { version: 1, lines: [['A00', 'Amar Opening', '1. Nh3']] }
  const ok = () => ({ ok: true, status: 200, json: async () => small })
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('memuat sekali per sesi dan memetakan ke EcoLine', async () => {
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEcoLines } = await import('./lines')
    const a = loadEcoLines()
    expect(loadEcoLines()).toBe(a)
    expect(await a).toEqual([{ id: 0, eco: 'A00', name: 'Amar Opening', pgn: '1. Nh3', plies: 1 }])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/eco-lines.json')
  })
  it('kegagalan tidak disimpan', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEcoLines } = await import('./lines')
    await expect(loadEcoLines()).rejects.toThrowError('offline')
    expect(await loadEcoLines()).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it('respons non-OK dianggap gagal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })))
    const { loadEcoLines } = await import('./lines')
    await expect(loadEcoLines()).rejects.toThrowError(/404/)
  })
})

describe('extensions', () => {
  const mk = (id: number, pgn: string): EcoLine => ({ id, eco: 'B10', name: `L${id}`, pgn, plies: tokens(pgn).length })
  const all = [mk(0, '1. e4 c6'), mk(1, '1. e4 c6 2. c4'), mk(2, '1. e4 c6 2. c4 d5'), mk(3, '1. e4 e5 2. Nf3')]
  it('hanya jalur yang melanjutkan, terpendek dulu', () => {
    expect(extensions(all, all[0]).map((l) => l.id)).toEqual([1, 2])
  })
  it('jalur yang dipotong bisa diperpanjang ke jalur aslinya', () => {
    expect(extensions(all, all[2], 2).map((l) => l.id)).toEqual([1, 2])
  })
})
