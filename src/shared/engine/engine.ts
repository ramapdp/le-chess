import type { PositionEval } from '@/shared/types/chess'

export type AnalyzeOptions = { fen: string; depth: number; multiPv: 1 | 2 }

export interface Engine {
  /** Satu analisis pada satu waktu. Panggilan lain antre. Hasil dari sudut pandang putih. */
  analyze(opts: AnalyzeOptions): Promise<PositionEval>
  /** Hentikan analisis berjalan dan semua antrean. Promise ditolak dengan AbortError. */
  stop(): void
  /** Matikan worker. */
  dispose(): void
}

export interface BotEngine extends Engine {
  /** Langkah (UCI) pada kekuatan `elo`; Stockfish menerima 1320–3190. Antre bersama `analyze`. */
  play(fen: string, elo: number): Promise<string>
}

export class EngineError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EngineError'
  }
}

export function abortError(): Error {
  const e = new Error('Dibatalkan')
  e.name = 'AbortError'
  return e
}
