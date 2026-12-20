import type { PositionEval } from '@/shared/types/chess'
import { abortError, EngineError, type AnalyzeOptions, type Engine } from './engine'
import { parseInfo, sideToMove, type ParsedInfo } from './uci'
import { tr } from '@/shared/i18n'

/** Bagian dari Worker yang dipakai. Worker asli memenuhi bentuk ini (lewat cast). */
export interface WorkerLike {
  postMessage(msg: string): void
  terminate(): void
  onmessage: ((e: { data: unknown }) => void) | null
  onerror: ((e: unknown) => void) | null
}

export type StockfishOptions = {
  createWorker: () => WorkerLike
  hashMb: number
  /** Batas waktu satu analisis, dan batas waktu start engine. */
  timeoutMs?: number
}

export function createStockfish({ createWorker, hashMb, timeoutMs = 60_000 }: StockfishOptions): Engine {
  let worker: WorkerLike | null = null
  let ready: Promise<WorkerLike> | null = null
  let listener: ((line: string) => void) | null = null
  let rejectCurrent: ((e: Error) => void) | null = null
  let generation = 0
  let chain: Promise<unknown> = Promise.resolve()

  /** Matikan worker, tolak pekerjaan yang sedang berjalan. Worker dibuat ulang pada panggilan berikutnya. */
  function kill(reason: Error) {
    worker?.terminate()
    worker = null
    ready = null
    listener = null
    const r = rejectCurrent
    rejectCurrent = null
    r?.(reason)
  }

  /** Tunggu baris yang memenuhi `done`, atau gagal bila timeout / kill. */
  function waitFor(done: (line: string) => boolean, label: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => kill(new EngineError(tr('Engine tidak menjawab ({label})', { label }))), timeoutMs)
      rejectCurrent = (e) => {
        clearTimeout(timer)
        reject(e)
      }
      listener = (line) => {
        if (!done(line)) return
        clearTimeout(timer)
        listener = null
        rejectCurrent = null
        resolve()
      }
    })
  }

  function start(): Promise<WorkerLike> {
    if (ready) return ready
    const p = (async () => {
      const w = createWorker()
      worker = w
      w.onmessage = (e) => listener?.(String(e.data))
      w.onerror = () => kill(new EngineError(tr('Engine gagal dimuat')))
      const uciok = waitFor((l) => l === 'uciok', 'uci')
      w.postMessage('uci')
      await uciok
      w.postMessage('setoption name Threads value 1')
      w.postMessage(`setoption name Hash value ${hashMb}`)
      const readyok = waitFor((l) => l === 'readyok', 'isready')
      w.postMessage('isready')
      await readyok
      return w
    })()
    ready = p
    p.catch(() => {
      if (ready === p) ready = null
    })
    return p
  }

  async function run(opts: AnalyzeOptions, myGeneration: number): Promise<PositionEval> {
    if (/[\r\n]/.test(opts.fen)) throw new EngineError(tr('FEN tidak valid'))
    if (myGeneration !== generation) throw abortError()
    const w = await start()
    if (myGeneration !== generation) throw abortError()
    const stm = sideToMove(opts.fen)
    const lines = new Map<number, ParsedInfo>()
    const finished = waitFor((line) => {
      if (line.startsWith('bestmove')) return true
      const info = parseInfo(line, stm)
      if (info) lines.set(info.multipv, info)
      return false
    }, 'analisis')
    w.postMessage(`setoption name MultiPV value ${opts.multiPv}`)
    w.postMessage(`position fen ${opts.fen}`)
    w.postMessage(`go depth ${opts.depth}`)
    await finished
    const sorted = [...lines.values()].sort((a, b) => a.multipv - b.multipv)
    if (sorted.length === 0) throw new EngineError(tr('Engine tidak mengembalikan evaluasi'))
    return { fen: opts.fen, lines: sorted.map((l) => ({ eval: l.eval, pv: l.pv })) }
  }

  return {
    analyze(opts) {
      const g = generation
      const p = chain.then(() => run(opts, g))
      chain = p.catch(() => undefined)
      return p
    },
    stop() {
      generation++
      kill(abortError())
    },
    dispose() {
      generation++
      kill(abortError())
    },
  }
}
