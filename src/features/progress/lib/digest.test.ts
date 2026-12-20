import { describe, expect, it } from 'vitest'
import type { SavedGame } from '@/features/game-review'
import { DIGEST_KEY, ensureDigests, loadDigests, makeDigest, saveDigest, writeDigests, type Digest } from './digest'
import { sideOf } from './identity'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const ENDING = '8/5k2/8/8/8/2K5/4R3/8 w - - 0 1'
const mv = (ply: number, label: string) => ({ ply, san: `m${ply}`, uci: 'a2a3', best: 'a2a3', eval: { cp: 0 }, label })
const run = (n: number) => Array.from({ length: n }, (_, i) => mv(i + 1, 'good'))

type Opts = {
  white?: string; black?: string; result?: string; moves: ReturnType<typeof mv>[]; left?: number | null; endFrom?: number
  fens?: string[]; evals?: unknown[]
}
function sg(o: Opts, pgn = 'p'): SavedGame {
  const n = Math.max(...o.moves.map((m) => m.ply))
  const fens = o.fens ?? Array.from({ length: n }, (_, i) => (o.endFrom !== undefined && i + 1 >= o.endFrom ? ENDING : START))
  const opening = { eco: 'B20', name: 'Sicilian Defense' }
  return {
    id: 'g', savedAt: 123, pgn, depth: 14,
    summary: { white: o.white ?? 'Me', black: o.black ?? 'Opp', result: o.result ?? '1-0', accuracy: { white: 80, black: 60 }, opening },
    result: { fens, evals: o.evals ?? [], moves: o.moves, accuracy: { white: 80, black: 60 }, opening, leftTheoryPly: o.left ?? null },
  } as unknown as SavedGame
}

describe('sideOf', () => {
  it('mencocokkan tanpa membedakan huruf besar-kecil, null bila tidak ada', () => {
    expect(sideOf('Magnus', 'Hikaru', ['hikaru'])).toBe('b')
    expect(sideOf(' MAGNUS ', 'Hikaru', ['magnus'])).toBe('w')
    expect(sideOf('A', 'B', ['c'])).toBeNull()
    expect(sideOf('A', 'B', [])).toBeNull()
  })
})

describe('makeDigest', () => {
  it('null bila username tidak cocok', () => {
    expect(makeDigest(sg({ moves: run(4) }), ['someone'])).toBeNull()
  })

  it('menghitung hanya langkah pemain, per fase; miss dihitung sebagai kesalahan', () => {
    const g = sg({
      moves: [mv(1, 'blunder'), mv(2, 'blunder'), mv(3, 'good'), mv(25, 'mistake'), mv(41, 'miss')],
      endFrom: 41,
    })
    const d = makeDigest(g, ['me'])!
    expect(d.phases).toEqual({
      opening: { moves: 2, errors: 1 },
      middle: { moves: 1, errors: 1 },
      end: { moves: 1, errors: 1 },
    })
    expect(d).toMatchObject({ color: 'w', accuracy: 80, playedAt: 123, opening: { eco: 'B20', name: 'Sicilian Defense' } })
  })

  it('hasil dilihat dari sisi pemain; hasil belum selesai tidak dihitung', () => {
    expect(makeDigest(sg({ white: 'me', result: '0-1', moves: run(2) }), ['me'])!.result).toBe('loss')
    expect(makeDigest(sg({ white: 'Opp', black: 'me', result: '0-1', moves: run(2) }), ['me'])!.result).toBe('win')
    expect(makeDigest(sg({ white: 'me', result: '1/2-1/2', moves: run(2) }), ['me'])!.result).toBe('draw')
    expect(makeDigest(sg({ white: 'me', result: '*', moves: run(2) }), ['me'])).toBeNull()
  })

  it('exit hanya bila langkah pertama di luar teori adalah langkah pemain dan <= ply 16', () => {
    expect(makeDigest(sg({ moves: run(6), left: 5 }), ['me'])!.exit).toEqual({ ply: 5, san: ['m1', 'm2', 'm3', 'm4'] })
    expect(makeDigest(sg({ moves: run(6), left: 6 }), ['me'])!.exit).toBeNull() // langkah lawan
    expect(makeDigest(sg({ moves: run(18), left: 17 }), ['me'])!.exit).toBeNull() // terlalu dalam
    expect(makeDigest(sg({ moves: run(6), left: null }), ['me'])!.exit).toBeNull()
  })

  it('key sama untuk PGN sama, beda untuk PGN lain', () => {
    const a = makeDigest(sg({ moves: run(2) }, 'x'), ['me'])!
    expect(makeDigest(sg({ moves: run(2) }, 'x'), ['me'])!.key).toBe(a.key)
    expect(makeDigest(sg({ moves: run(2) }, 'y'), ['me'])!.key).not.toBe(a.key)
  })
})

describe('penyimpanan digest', () => {
  const d = (key: string, playedAt = 1): Digest => ({
    key, playedAt, color: 'w', result: 'win', opening: null, accuracy: null,
    phases: { opening: { moves: 1, errors: 0 }, middle: { moves: 0, errors: 0 }, end: { moves: 0, errors: 0 } }, exit: null,
  })

  it('terbaru di depan, kunci sama menggantikan, dibatasi 200', () => {
    const kv = mem()
    saveDigest(kv, d('a'))
    saveDigest(kv, d('b'))
    saveDigest(kv, d('a', 9))
    expect(loadDigests(kv).map((x) => x.key)).toEqual(['a', 'b'])
    for (let i = 0; i < 250; i++) saveDigest(kv, d(`k${i}`))
    expect(loadDigests(kv)).toHaveLength(200)
  })

  it('data rusak dibaca sebagai kosong', () => {
    const kv = mem()
    kv.setItem(DIGEST_KEY, '{oops')
    expect(loadDigests(kv)).toEqual([])
    kv.setItem(DIGEST_KEY, JSON.stringify({ version: 1, items: [{ key: 1 }, d('ok')] }))
    expect(loadDigests(kv).map((x) => x.key)).toEqual(['ok'])
  })

  it('ensureDigests mengisi dari game tersimpan hanya bila kunci belum ada', () => {
    const kv = mem()
    ensureDigests(kv, [sg({ moves: run(2) }, 'x')], ['me'])
    expect(loadDigests(kv)).toHaveLength(1)
    ensureDigests(kv, [sg({ moves: run(2) }, 'y')], ['me'])
    expect(loadDigests(kv)).toHaveLength(1)
  })

  it('ensureDigests tidak menulis kunci bila belum ada yang cocok (dicoba lagi nanti)', () => {
    const kv = mem()
    ensureDigests(kv, [sg({ moves: run(2) })], [])
    expect(kv.getItem(DIGEST_KEY)).toBeNull()
  })
})

describe('cats (jenis kesalahan)', () => {
  const FB = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
  const ev = (fen: string, e: object, pv: string[]) => ({ fen, lines: [{ eval: e, pv }] })
  // Ply 1: miss yang melewatkan mat (-> 'mat'). Ply 3: blunder tanpa evaluasi tersimpan (-> 'posisi').
  const game = (pgn = 'p') =>
    sg({
      moves: [{ ...mv(1, 'miss'), uci: 'g1f1', best: 'a1a8' }, mv(2, 'good'), mv(3, 'blunder')],
      fens: [FB, START, START],
      evals: [ev(FB, { mate: 1 }, ['a1a8']), ev(FB, { cp: 300 }, [])],
    }, pgn)

  it('makeDigest mengisi cats dan jumlahnya sama dengan errors di semua fase', () => {
    const d = makeDigest(game(), ['me'])!
    expect(d.cats).toEqual({ mat: 1, posisi: 1 })
    const errors = d.phases.opening.errors + d.phases.middle.errors + d.phases.end.errors
    expect(Object.values(d.cats!).reduce((a, b) => a + b, 0)).toBe(errors)
  })

  it('game tanpa kesalahan: cats objek kosong, bukan undefined', () => {
    expect(makeDigest(sg({ moves: run(4) }), ['me'])!.cats).toEqual({})
  })

  it('ensureDigests mengisi cats digest lama dari game yang masih tersimpan', () => {
    const kv = mem()
    const old = { ...makeDigest(game(), ['me'])!, cats: undefined }
    writeDigests(kv, [old])
    expect(loadDigests(kv)[0].cats).toBeUndefined()
    ensureDigests(kv, [game()], ['me'])
    expect(loadDigests(kv)[0].cats).toEqual({ mat: 1, posisi: 1 })
  })

  it('digest lama yang game penuhnya sudah terbuang dibiarkan tanpa cats', () => {
    const kv = mem()
    writeDigests(kv, [{ ...makeDigest(game(), ['me'])!, cats: undefined }])
    ensureDigests(kv, [], ['me'])
    expect(loadDigests(kv)[0].cats).toBeUndefined()
  })

  it('cats yang bentuknya salah membuat digest ditolak saat dibaca', () => {
    const kv = mem()
    const good = makeDigest(game(), ['me'])!
    kv.setItem(DIGEST_KEY, JSON.stringify({ version: 1, items: [{ ...good, key: 'bad1', cats: { garpu: 'x' } }, { ...good, key: 'bad2', cats: { bukan: 1 } }, good] }))
    expect(loadDigests(kv).map((d) => d.key)).toEqual([good.key])
  })
})
