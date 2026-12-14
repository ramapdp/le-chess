import { describe, expect, it } from 'vitest'
import { abortError, type Engine } from '@/shared/engine/engine'
import { parseGame, reviewGame } from './review'
import { SAMPLE_PGN as OPERA } from './sample'

const FOOLS_MATE = '1. f3 e5 2. g4 Qh4#'
/** Engine palsu: semua posisi seimbang, tanpa saran langkah. */
function fakeEngine(): Engine & { fens: string[] } {
  const fens: string[] = []
  return {
    fens,
    analyze: async (o) => {
      fens.push(o.fen)
      return { fen: o.fen, lines: [{ eval: { cp: 0 }, pv: [] }, { eval: { cp: 0 }, pv: [] }] }
    },
    stop: () => {},
    dispose: () => {},
  }
}

describe('parseGame', () => {
  it('mengubah PGN menjadi info langkah dan FEN', () => {
    const g = parseGame(FOOLS_MATE, () => false)
    expect(g.infos.map((m) => m.san)).toEqual(['f3', 'e5', 'g4', 'Qh4#'])
    expect(g.infos.map((m) => m.uci)).toEqual(['f2f3', 'e7e5', 'g2g4', 'd8h4'])
    expect(g.infos.map((m) => m.color)).toEqual(['w', 'b', 'w', 'b'])
    expect(g.fens.length).toBe(5)
    expect(g.infos[0].legalCount).toBe(20)
    expect(g.infos[3].isMate).toBe(true)
    expect(g.terminal).toEqual({ eval: { mate: -1 }, pv: [] }) // hitam memberi mat
  })
  it('mencatat petak penangkapan', () => {
    const g = parseGame(OPERA, () => false)
    expect(g.infos[6].captureSquare).toBe('e5') // ply 7 = 4. dxe5
    expect(g.infos[6].san).toBe('dxe5')
    expect(g.infos[0].captureSquare).toBeNull()
  })
  it('isBook dipanggil dengan EPD 4 bidang', () => {
    const seen: string[] = []
    parseGame(FOOLS_MATE, (e) => (seen.push(e), false))
    expect(seen[0].split(' ').length).toBe(4)
  })
  it('PGN tanpa langkah atau rusak -> ReviewError', () => {
    expect(() => parseGame('', () => false)).toThrowError(/PGN/)
    expect(() => parseGame('ini bukan pgn', () => false)).toThrowError(/PGN/)
  })
})

describe('reviewGame', () => {
  it('menganalisis tiap posisi non-terminal dan mengembalikan satu hasil per ply', async () => {
    const engine = fakeEngine()
    const progress: number[] = []
    const r = await reviewGame({
      pgn: FOOLS_MATE, engine, depth: 8, onProgress: (d) => progress.push(d),
    })
    expect(engine.fens.length).toBe(4) // posisi terakhir (skakmat) tidak dianalisis
    expect(r.moves.length).toBe(4)
    expect(r.fens.length).toBe(5)
    expect(r.evals.length).toBe(5)
    expect(progress).toEqual([1, 2, 3, 4, 5])
    expect(r.moves[3].label).toBe('best') // langkah mat
  })

  it('game Opera: 33 ply, posisi mat tidak dianalisis', async () => {
    const engine = fakeEngine()
    const r = await reviewGame({ pgn: OPERA, engine, depth: 8 })
    expect(r.moves.length).toBe(33)
    expect(engine.fens.length).toBe(33)
  })

  it('signal yang dibatalkan menghentikan analisis dan tidak mengembalikan hasil', async () => {
    const engine = fakeEngine()
    const ctl = new AbortController()
    const p = reviewGame({
      pgn: OPERA, engine, depth: 8, signal: ctl.signal, onProgress: (d) => d === 2 && ctl.abort(),
    })
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    expect(engine.fens.length).toBe(2)
  })

  it('abort saat analisis berjalan memanggil engine.stop()', async () => {
    let stopped = false
    let rejectAnalyze: (e: Error) => void = () => {}
    const engine: Engine = {
      analyze: () => new Promise((_, rej) => (rejectAnalyze = rej)),
      stop: () => {
        stopped = true
        rejectAnalyze(abortError())
      },
      dispose: () => {},
    }
    const ctl = new AbortController()
    const p = reviewGame({ pgn: FOOLS_MATE, engine, depth: 8, signal: ctl.signal })
    setTimeout(() => ctl.abort(), 5)
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    expect(stopped).toBe(true)
  })

  it('beforeEach dipanggil sebelum tiap posisi', async () => {
    let n = 0
    await reviewGame({ pgn: FOOLS_MATE, engine: fakeEngine(), depth: 8, beforeEach: async () => void n++ })
    expect(n).toBe(5)
  })
})

describe('bukaan', () => {
  const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

  it('tanpa identify: opening dan leftTheoryPly null', async () => {
    const r = await reviewGame({ pgn: FOOLS_MATE, engine: fakeEngine(), depth: 8 })
    expect(r.opening).toBeNull()
    expect(r.leftTheoryPly).toBeNull()
  })

  it('identify menerima langkah UCI dan hasilnya masuk ke ReviewResult', async () => {
    const seen: string[][] = []
    const r = await reviewGame({
      pgn: FOOLS_MATE,
      engine: fakeEngine(),
      depth: 8,
      identify: (moves) => (seen.push(moves), { opening: { eco: 'A00', name: "Barnes Opening: Fool's Mate" }, leftTheoryPly: 3 }),
    })
    expect(seen).toEqual([['f2f3', 'e7e5', 'g2g4', 'd8h4']])
    expect(r.opening).toEqual({ eco: 'A00', name: "Barnes Opening: Fool's Mate" })
    expect(r.leftTheoryPly).toBe(3)
  })

  it('isBook terisi: langkah teori berlabel Book, setelah keluar teori tidak lagi', async () => {
    const theory = new Set(parseGame(FOOLS_MATE, () => false).fens.slice(1, 3).map(epd)) // posisi setelah ply 1 dan 2
    const r = await reviewGame({
      pgn: FOOLS_MATE,
      engine: fakeEngine(),
      depth: 8,
      isBook: (e) => theory.has(e),
    })
    expect(r.moves.map((m) => m.label === 'book')).toEqual([true, true, false, false])
  })
})
