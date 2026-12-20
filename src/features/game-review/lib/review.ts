import { Chess, type Move } from 'chess.js'
import { abortError, type Engine } from '@/shared/engine/engine'
import type { Opening, PositionEval } from '@/shared/types/chess'
import { CONFIG } from './config'
import { classifyGame, type GameClassification, type MoveInfo } from './classifyGame'
import { tr } from '@/shared/i18n'

export class ReviewError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ReviewError'
  }
}

export type ReviewOptions = {
  pgn: string
  engine: Engine
  depth: number
  /** Posisi (EPD) ada di data teori? Bawaan: tidak pernah. Diisi `Eco.isBookPosition`. */
  isBook?: (epd: string) => boolean
  /** Bukaan terdalam dan ply pertama di luar teori. Bawaan: tidak ada. Diisi `Eco.identify`. */
  identify?: (uciMoves: string[]) => { opening: Opening | null; leftTheoryPly: number | null }
  onProgress?: (done: number, total: number) => void
  signal?: AbortSignal
  /** Dipanggil sebelum tiap posisi; dipakai untuk menjeda saat tab tersembunyi. */
  beforeEach?: () => Promise<void>
}

export type ReviewResult = GameClassification & {
  /** fens[i] = posisi setelah i ply (fens[0] = posisi awal). */
  fens: string[]
  evals: PositionEval[]
  opening: Opening | null
  /** Ply pertama (1-based) di luar teori; null bila seluruh game masih teori atau data bukaan tidak ada. */
  leftTheoryPly: number | null
}

export const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export const moveInfo = (m: Move, ply: number, isBook: boolean): MoveInfo => ({
  ply,
  san: m.san,
  uci: m.from + m.to + (m.promotion ?? ''),
  color: m.color,
  fenBefore: m.before,
  fenAfter: m.after,
  legalCount: new Chess(m.before).moves().length,
  captureSquare: m.captured ? m.to : null,
  isMate: m.san.endsWith('#'),
  isBook,
})

export function parseGame(pgn: string, isBook: (epd: string) => boolean) {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    throw new ReviewError(tr('PGN tidak valid'))
  }
  const history = chess.history({ verbose: true })
  if (history.length === 0) throw new ReviewError(tr('PGN tidak berisi langkah'))
  if (history.length > CONFIG.maxPly) throw new ReviewError(tr('Game terlalu panjang (maks {n} ply)', { n: CONFIG.maxPly }))

  const infos = history.map((m, i) => moveInfo(m, i + 1, isBook(epd(m.after))))
  const fens = [history[0].before, ...history.map((m) => m.after)]

  // Posisi terakhir yang sudah selesai tidak dikirim ke engine.
  const last = history[history.length - 1]
  const end = new Chess(last.after)
  let terminal: PositionEval['lines'][number] | null = null
  if (end.isCheckmate()) terminal = { eval: { mate: last.color === 'w' ? 1 : -1 }, pv: [] }
  else if (end.isGameOver()) terminal = { eval: { cp: 0 }, pv: [] }

  return { infos, fens, terminal }
}

export async function reviewGame(o: ReviewOptions): Promise<ReviewResult> {
  const { infos, fens, terminal } = parseGame(o.pgn, o.isBook ?? (() => false))
  const stop = () => o.engine.stop()
  o.signal?.addEventListener('abort', stop, { once: true })
  try {
    const evals: PositionEval[] = []
    for (let i = 0; i < fens.length; i++) {
      if (o.signal?.aborted) throw abortError()
      await o.beforeEach?.()
      if (i === fens.length - 1 && terminal) {
        evals.push({ fen: fens[i], lines: [terminal] })
      } else {
        evals.push(await o.engine.analyze({ fen: fens[i], depth: o.depth, multiPv: 2 }))
      }
      o.onProgress?.(i + 1, fens.length)
    }
    const book = o.identify?.(infos.map((m) => m.uci)) ?? { opening: null, leftTheoryPly: null }
    return { fens, evals, ...classifyGame(infos, evals), opening: book.opening, leftTheoryPly: book.leftTheoryPly }
  } finally {
    o.signal?.removeEventListener('abort', stop)
  }
}
