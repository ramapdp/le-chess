import { describe, expect, it } from 'vitest'
import { createStockfish, type WorkerLike } from './stockfish'

const WHITE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const BLACK_FEN = '8/8/8/8/8/8/8/K6k b - - 0 1'

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null
  onerror: WorkerLike['onerror'] = null
  terminated = false
  cmds: string[] = []
  constructor(private script: (cmd: string, w: FakeWorker) => void) {}
  emit(...lines: string[]) {
    setTimeout(() => {
      if (!this.terminated) lines.forEach((l) => this.onmessage?.({ data: l }))
    }, 0)
  }
  postMessage(m: string) {
    this.cmds.push(m)
    this.script(m, this)
  }
  terminate() {
    this.terminated = true
  }
}

/** Engine palsu: menjawab handshake, dan `go` dengan baris yang diberikan `goReply`. */
function setup(goReply: (fen: string) => string[] | null) {
  const workers: FakeWorker[] = []
  let busy = false
  let fen = ''
  const create = () => {
    const w = new FakeWorker((cmd, self) => {
      if (cmd === 'uci') self.emit('id name Fake', 'uciok')
      else if (cmd === 'isready') self.emit('readyok')
      else if (cmd.startsWith('position fen ')) fen = cmd.slice('position fen '.length)
      else if (cmd.startsWith('go ')) {
        if (busy) throw new Error('go dijalankan paralel')
        const reply = goReply(fen)
        if (reply === null) return // tidak menjawab (untuk tes timeout)
        busy = true
        setTimeout(() => (busy = false), 0) // dijadwalkan sebelum emit: bersih tepat sebelum bestmove tiba
        self.emit(...reply, 'bestmove e2e4')
      }
    })
    workers.push(w)
    return w
  }
  return { create, workers }
}

const REPLY = ['info depth 8 multipv 1 score cp 30 pv e2e4 e7e5', 'info depth 8 multipv 2 score cp 10 pv d2d4 d7d5']

describe('createStockfish', () => {
  it('play membatasi ELO dan mengembalikan langkah dari bestmove; analyze mematikan pembatas', async () => {
    const { create, workers } = setup(() => REPLY)
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    expect(await engine.play(WHITE_FEN, 800)).toBe('e2e4')
    expect(workers[0].cmds).toContain('setoption name UCI_LimitStrength value true')
    expect(workers[0].cmds).toContain('setoption name UCI_Elo value 1320')
    await engine.analyze({ fen: WHITE_FEN, depth: 8, multiPv: 1 })
    expect(workers[0].cmds).toContain('setoption name UCI_LimitStrength value false')
  })

  it('mengatur Threads dan Hash, dan mengembalikan garis terurut', async () => {
    const { create, workers } = setup(() => REPLY)
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const r = await engine.analyze({ fen: WHITE_FEN, depth: 8, multiPv: 2 })
    expect(r.lines.map((l) => l.eval)).toEqual([{ cp: 30 }, { cp: 10 }])
    expect(workers[0].cmds).toContain('setoption name Threads value 1')
    expect(workers[0].cmds).toContain('setoption name Hash value 16')
    expect(workers[0].cmds).toContain('setoption name MultiPV value 2')
    expect(workers[0].cmds).toContain('go depth 8')
  })

  it('menormalkan skor ke sudut pandang putih dan memakai info terakhir per multipv', async () => {
    const { create } = setup(() => [
      'info depth 8 multipv 2 score cp 80 pv h1h2',
      'info depth 8 multipv 1 score cp 50 pv h1g1',
      'info depth 10 multipv 1 score cp 60 pv h1g1',
    ])
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const r = await engine.analyze({ fen: BLACK_FEN, depth: 10, multiPv: 2 })
    expect(r.lines.map((l) => l.eval)).toEqual([{ cp: -60 }, { cp: -80 }])
  })

  it('menjalankan analisis satu per satu', async () => {
    const { create } = setup(() => REPLY)
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const [a, b] = await Promise.all([
      engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 }),
      engine.analyze({ fen: BLACK_FEN, depth: 5, multiPv: 1 }),
    ])
    expect(a.fen).toBe(WHITE_FEN)
    expect(b.fen).toBe(BLACK_FEN) // setup() melempar bila dua `go` tumpang tindih
  })

  it('stop() menolak analisis berjalan dan antrean dengan AbortError, lalu worker dibuat ulang', async () => {
    const { create, workers } = setup((fen) => (fen === BLACK_FEN ? null : REPLY))
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const running = engine.analyze({ fen: BLACK_FEN, depth: 5, multiPv: 1 })
    const queued = engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })
    const settled = Promise.allSettled([running, queued])
    await new Promise((r) => setTimeout(r, 20))
    engine.stop()
    const [a, b] = await settled
    expect(a.status === 'rejected' && a.reason.name).toBe('AbortError')
    expect(b.status === 'rejected' && b.reason.name).toBe('AbortError')
    expect(workers[0].terminated).toBe(true)

    const again = await engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })
    expect(again.lines.length).toBe(2)
    expect(workers.length).toBe(2)
  })

  it('timeout menolak dengan EngineError dan mematikan worker', async () => {
    const { create, workers } = setup(() => null)
    const engine = createStockfish({ createWorker: create, hashMb: 16, timeoutMs: 30 })
    await expect(engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })).rejects.toMatchObject({
      name: 'EngineError',
    })
    expect(workers[0].terminated).toBe(true)
  })

  it('worker yang gagal dimuat menolak dengan EngineError', async () => {
    const engine = createStockfish({
      hashMb: 16,
      createWorker: () => {
        const w = new FakeWorker(() => setTimeout(() => w.onerror?.({}), 0))
        return w
      },
    })
    await expect(engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })).rejects.toMatchObject({
      name: 'EngineError',
    })
  })

  it('FEN dengan newline ditolak sebelum dikirim', async () => {
    const { create, workers } = setup(() => REPLY)
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    await expect(engine.analyze({ fen: 'x\nquit', depth: 5, multiPv: 1 })).rejects.toMatchObject({
      name: 'EngineError',
    })
    expect(workers.length).toBe(0)
  })
})
