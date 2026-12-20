import { describe, expect, it } from 'vitest'
import { makeSavedGame, saveGame } from '@/features/game-review/lib/history'
import type { ReviewResult } from '@/features/game-review/lib/review'
import { loadDeck, loadStats, saveDeck, saveStats, START_STATS, type Card } from '@/features/puzzles'
import { exportBackup, importBackup } from './backup'
import { loadDigests, saveDigest, type Digest } from './digest'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}
const digest = (key: string): Digest => ({
  key, playedAt: 1, color: 'w', result: 'win', opening: null, accuracy: 80,
  phases: { opening: { moves: 1, errors: 0 }, middle: { moves: 0, errors: 0 }, end: { moves: 0, errors: 0 } }, exit: null,
})
const card: Card = { id: 'c', fen: 'F', line: ['e2e4'], color: 'w', rating: 1200, ply: 3, level: 1, due: 5 }
const RESULT = { fens: [], evals: [], moves: [], accuracy: { white: 1, black: 1 }, opening: null, leftTheoryPly: null } as unknown as ReviewResult

function filled(): KV {
  const kv = mem()
  saveDigest(kv, digest('d1'))
  saveDeck(kv, [card])
  saveGame(kv, makeSavedGame('1. e4 e5', 14, RESULT, 1_000))
  saveStats(kv, 'game', { ...START_STATS, solved: 4 })
  return kv
}

describe('cadangan', () => {
  it('ekspor lalu impor ke penyimpanan kosong memulihkan semuanya', () => {
    const out = mem()
    const r = importBackup(out, JSON.stringify(exportBackup(filled())))
    expect(r).toEqual({ ok: true, digests: 1, cards: 1, games: 1 })
    expect(loadDigests(out)).toEqual([digest('d1')])
    expect(loadDeck(out)).toEqual([card])
    expect(loadStats(out, 'game').solved).toBe(4)
  })

  it('impor menggabungkan: mengulang tidak menggandakan, data lokal dipertahankan', () => {
    const kv = filled()
    saveDigest(kv, digest('local-only'))
    const text = JSON.stringify(exportBackup(filled()))
    importBackup(kv, text)
    importBackup(kv, text)
    expect(loadDigests(kv).map((d) => d.key).sort()).toEqual(['d1', 'local-only'])
    expect(loadDeck(kv)).toHaveLength(1)
  })

  it('statistik: yang punya lebih banyak percobaan menang', () => {
    const kv = mem()
    saveStats(kv, 'game', { ...START_STATS, solved: 10 })
    importBackup(kv, JSON.stringify(exportBackup(filled()))) // solved 4 < 10
    expect(loadStats(kv, 'game').solved).toBe(10)
  })

  it('berkas rusak ditolak dan data lama tidak berubah', () => {
    const kv = filled()
    const before = JSON.stringify(exportBackup(kv))
    expect(importBackup(kv, '{oops')).toMatchObject({ ok: false })
    expect(importBackup(kv, JSON.stringify({ app: 'lain', version: 1 }))).toMatchObject({ ok: false })
    expect(importBackup(kv, JSON.stringify({ app: 'le-chess', version: 2 }))).toMatchObject({ ok: false })
    expect(JSON.stringify(exportBackup(kv))).toBe(before)
  })

  it('gabungan memilih item yang punya kategori; cadangan lama tanpa kategori tetap valid', () => {
    const kv = filled() // lokal: digest d1 dan kartu 'F' tanpa kategori
    const incoming = {
      ...exportBackup(filled()),
      digests: [{ ...digest('d1'), cats: { garpu: 2 } }],
      deck: [{ ...card, kind: 'garpu' as const }],
    }
    expect(importBackup(kv, JSON.stringify(incoming))).toMatchObject({ ok: true })
    expect(loadDigests(kv).find((d) => d.key === 'd1')?.cats).toEqual({ garpu: 2 })
    expect(loadDeck(kv)[0].kind).toBe('garpu')

    // Sebaliknya: lokal sudah berkategori, cadangan lama tanpa kategori tidak menimpanya.
    importBackup(kv, JSON.stringify(exportBackup(filled())))
    expect(loadDigests(kv).find((d) => d.key === 'd1')?.cats).toEqual({ garpu: 2 })
    expect(loadDeck(kv)[0].kind).toBe('garpu')
  })

  it('entri yang bentuknya salah dibuang, sisanya tetap masuk', () => {
    const kv = mem()
    const text = JSON.stringify({ ...exportBackup(filled()), digests: [{ key: 1 }, digest('ok')], deck: [{ id: 1 }] })
    expect(importBackup(kv, text)).toMatchObject({ ok: true, digests: 1, cards: 0 })
  })
})
