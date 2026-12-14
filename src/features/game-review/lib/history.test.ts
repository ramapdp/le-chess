import { describe, expect, it } from 'vitest'
import {
  getGame, listGames, makeSavedGame, MAX_GAMES, removeGame, saveGame, STORAGE_KEY, type KV, type SavedGame,
} from './history'
import type { ReviewResult } from './review'

const RESULT: ReviewResult = {
  fens: [], evals: [], moves: [], accuracy: { white: 91.2, black: 78.5 },
  opening: { eco: 'C41', name: 'Philidor Defense' }, leftTheoryPly: 8,
}

/** Penyimpanan di memori; `limit` meniru kuota: setItem melempar bila nilai lebih panjang. */
function memory(limit = Infinity): KV & { raw: () => string | null; put: (v: string) => void } {
  let v: string | null = null
  return {
    getItem: () => v,
    setItem: (_k, val) => {
      if (val.length > limit) throw new Error('QuotaExceededError')
      v = val
    },
    raw: () => v,
    put: (x) => { v = x },
  }
}

/** Game uji dengan id dan PGN yang pasti (panjang id sama agar ukuran tersimpan terduga). */
const game = (n: number, depth = 14): SavedGame => ({
  ...makeSavedGame(`pgn-${n}`, depth, RESULT, 1_000 + n),
  id: `id-${n}`,
})

describe('makeSavedGame', () => {
  it('membaca nama pemain dan hasil dari header PGN', () => {
    const pgn = '[White "Magnus"]\n[Black "Hikaru"]\n[Result "1-0"]\n\n1. e4 e5 1-0'
    const g = makeSavedGame(pgn, 14, RESULT, 5)
    expect(g.summary).toEqual({
      white: 'Magnus', black: 'Hikaru', result: '1-0',
      accuracy: { white: 91.2, black: 78.5 }, opening: { eco: 'C41', name: 'Philidor Defense' },
    })
    expect(g).toMatchObject({ pgn, depth: 14, savedAt: 5, result: RESULT })
    expect(g.id).toMatch(/^[0-9a-z]+-[0-9a-z]+$/)
  })

  it('tanpa header (atau "?"): Putih, Hitam, "*"', () => {
    expect(makeSavedGame('1. e4 e5', 12, RESULT, 5).summary).toMatchObject({ white: 'Putih', black: 'Hitam', result: '*' })
    expect(makeSavedGame('bukan pgn', 12, RESULT, 5).summary).toMatchObject({ white: 'Putih', black: 'Hitam', result: '*' })
  })
})

describe('penyimpanan', () => {
  it('menyimpan dan membaca, terbaru di depan', () => {
    const kv = memory()
    saveGame(kv, game(1))
    saveGame(kv, game(2))
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-2', 'id-1'])
    expect(getGame(kv, 'id-1')?.pgn).toBe('pgn-1')
    expect(getGame(kv, 'tidak-ada')).toBeUndefined()
    expect(JSON.parse(kv.raw()!).version).toBe(1)
  })

  it(`maksimal ${MAX_GAMES} game: yang tertua dibuang`, () => {
    const kv = memory()
    for (let n = 1; n <= 12; n++) saveGame(kv, game(n))
    const ids = listGames(kv).map((g) => g.id)
    expect(ids).toHaveLength(MAX_GAMES)
    expect(ids[0]).toBe('id-12')
    expect(ids).not.toContain('id-1')
    expect(ids).not.toContain('id-2')
  })

  it('PGN dan depth yang sama menggantikan entri lama; depth berbeda terpisah', () => {
    const kv = memory()
    saveGame(kv, game(1, 14))
    saveGame(kv, game(2, 14))
    saveGame(kv, { ...game(3, 14), pgn: 'pgn-1' }) // PGN sama dengan game 1, depth sama
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-3', 'id-2'])
    saveGame(kv, { ...game(4, 18), pgn: 'pgn-2' }) // PGN sama dengan game 2, depth berbeda
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-4', 'id-3', 'id-2'])
  })

  it('removeGame menghapus satu entri', () => {
    const kv = memory()
    saveGame(kv, game(1))
    saveGame(kv, game(2))
    removeGame(kv, 'id-1')
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-2'])
  })
})

describe('data rusak dan kuota', () => {
  it('JSON rusak, versi tidak cocok, atau entri cacat dibaca sebagai kosong', () => {
    const kv = memory()
    kv.put('{bukan json')
    expect(listGames(kv)).toEqual([])
    kv.put(JSON.stringify({ version: 2, games: [game(1)] }))
    expect(listGames(kv)).toEqual([])
    kv.put(JSON.stringify({ version: 1, games: [{ id: 'x' }, game(1)] }))
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-1'])
  })

  it('setelah data rusak, menyimpan tetap berhasil', () => {
    const kv = memory()
    kv.put('{bukan json')
    expect(saveGame(kv, game(1))).toBe(true)
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-1'])
  })

  it('kuota penuh: entri tertua dibuang sampai muat', () => {
    const limit = JSON.stringify({ version: 1, games: [game(2), game(1)] }).length
    const kv = memory(limit)
    expect(saveGame(kv, game(1))).toBe(true)
    expect(saveGame(kv, game(2))).toBe(true)
    expect(saveGame(kv, game(3))).toBe(true) // [3, 2, 1] terlalu besar -> buang 1
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-3', 'id-2'])
  })

  it('game yang sendirian pun tidak muat: false, data lama tidak berubah', () => {
    const kv = memory(JSON.stringify({ version: 1, games: [game(1)] }).length)
    expect(saveGame(kv, game(1))).toBe(true)
    const big = { ...game(2), pgn: 'x'.repeat(10_000) }
    expect(saveGame(kv, big)).toBe(false)
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-1'])
  })

  it('kunci penyimpanan sesuai spec', () => {
    expect(STORAGE_KEY).toBe('le-chess:reviews:v1')
  })
})
