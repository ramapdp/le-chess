import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { buildEco, buildLines, parseTsv } from './buildEco'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -'
const AFTER_E4_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -'

describe('parseTsv', () => {
  it('melewati header dan baris kosong, memisah kolom dengan tab', () => {
    const text = 'eco\tname\tpgn\nB00\tKing\'s Pawn Game\t1. e4\n\nA00\tAmar Opening\t1. Nh3\n'
    expect(parseTsv(text)).toEqual([
      { eco: 'B00', name: "King's Pawn Game", pgn: '1. e4' },
      { eco: 'A00', name: 'Amar Opening', pgn: '1. Nh3' },
    ])
  })
  it('baris dengan kolom kurang atau lebih -> galat', () => {
    expect(() => parseTsv('eco\tname\tpgn\nB00\tHanya dua')).toThrowError(/tidak valid/)
    expect(() => parseTsv('eco\tname\tpgn\nB00\ta\t1. e4\tlebih')).toThrowError(/tidak valid/)
  })
})

describe('buildEco', () => {
  const rows = [
    { eco: 'B00', name: "King's Pawn Game", pgn: '1. e4' },
    { eco: 'C20', name: "King's Pawn Game: Open", pgn: '1. e4 e5' },
    { eco: 'C50', name: 'Italian Game', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4' },
  ]

  it('positions: semua posisi di jalur, hanya posisi akhir baris yang bernama', () => {
    const { positions } = buildEco(rows)
    expect(Object.keys(positions)).toHaveLength(6) // awal, e4, e5, Nf3, Nc6, Bc4
    expect(positions[START]).toBeNull()
    expect(positions[AFTER_E4]).toEqual({ eco: 'B00', name: "King's Pawn Game" })
    expect(positions[AFTER_E4_E5]).toEqual({ eco: 'C20', name: "King's Pawn Game: Open" })
    expect(Object.values(positions).filter(Boolean)).toHaveLength(3) // Nf3 dan Nc6 tanpa nama
  })

  it('next: langkah lanjutan UCI per posisi, terurut', () => {
    const { next } = buildEco([...rows, { eco: 'A40', name: "Queen's Pawn Game", pgn: '1. d4' }])
    expect(next[START]).toEqual(['d2d4', 'e2e4'])
    expect(next[AFTER_E4]).toEqual(['e7e5'])
    expect(next[AFTER_E4_E5]).toEqual(['g1f3'])
  })

  it('transposisi: dua baris ke posisi sama menjadi satu entri, nama pertama menang', () => {
    const { positions, next } = buildEco([
      { eco: 'A00', name: 'Pertama', pgn: '1. d4 Nf6 2. c4' },
      { eco: 'A00', name: 'Kedua', pgn: '1. c4 Nf6 2. d4' },
    ])
    const named = Object.values(positions).filter(Boolean)
    expect(named).toEqual([{ eco: 'A00', name: 'Pertama' }])
    expect(next[START]).toEqual(['c2c4', 'd2d4'])
  })

  it('langkah ilegal -> galat yang menyebut barisnya', () => {
    expect(() => buildEco([{ eco: 'Z99', name: 'Rusak', pgn: '1. e5' }])).toThrowError(/Z99 Rusak/)
  })

  it('kunci terurut agar hasil deterministik', () => {
    const { positions, next } = buildEco(rows)
    const keys = Object.keys(positions)
    expect(keys).toEqual([...keys].sort())
    expect(Object.keys(next)).toEqual([...Object.keys(next)].sort())
  })
})

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const real = [...'abcde'].flatMap((v) => parseTsv(read(`../../../../data/eco/${v}.tsv`)))

describe('data ECO nyata', () => {
  it('jumlah baris wajar', () => {
    expect(real.length).toBe(3865)
  })

  it('public/eco.json sesuai data/eco (bila gagal: jalankan `npm run build-eco`)', () => {
    expect(JSON.stringify(buildEco(real)) + '\n').toBe(read('../../../../public/eco.json'))
  })

  it('skema: versi 1, semua EPD berisi 4 bidang, jumlah posisi wajar', () => {
    const eco = buildEco(real)
    expect(eco.version).toBe(1)
    const keys = [...Object.keys(eco.positions), ...Object.keys(eco.next)]
    expect(keys.every((k) => k.split(' ').length === 4)).toBe(true)
    expect(Object.keys(eco.positions).length).toBeGreaterThan(5000)
    expect(Object.keys(eco.positions).length).toBeLessThan(20000)
    expect(eco.next[START]).toHaveLength(20) // semua 20 langkah pertama ada di data
  })

  it('deterministik antar-eksekusi', () => {
    expect(JSON.stringify(buildEco(real))).toBe(JSON.stringify(buildEco(real)))
  })
})

describe('buildLines', () => {
  it('memetakan baris ke [eco, nama, pgn] dengan urutan yang sama', () => {
    const rows = [
      { eco: 'B00', name: "King's Pawn Game", pgn: '1. e4' },
      { eco: 'C60', name: 'Ruy Lopez', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5' },
    ]
    expect(buildLines(rows)).toEqual({
      version: 1,
      lines: [
        ['B00', "King's Pawn Game", '1. e4'],
        ['C60', 'Ruy Lopez', '1. e4 e5 2. Nf3 Nc6 3. Bb5'],
      ],
    })
  })
})

describe('eco-lines.json nyata', () => {
  it('cocok dengan data/eco (bila gagal: jalankan `npm run build-eco`)', () => {
    expect(JSON.stringify(buildLines(real)) + '\n').toBe(read('../../../../public/eco-lines.json'))
  })
  it('jumlah baris sama dengan TSV, dan semua PGN legal (buildEco memutar semuanya)', () => {
    const lines = buildLines(real).lines
    expect(lines).toHaveLength(3865)
    expect(() => buildEco(real)).not.toThrow()
  })
})
