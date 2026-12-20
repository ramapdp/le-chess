import { useCallback, useEffect, useRef, useState } from 'react'
import { createBrowserEngine } from '@/shared/engine/browser'
import { loadEco } from '@/features/openings'
import type { Engine } from '@/shared/engine/engine'
import type { PositionEval } from '@/shared/types/chess'
import { whenVisible } from '@/shared/lib/visibility'
import { browserStorage, makeSavedGame, saveGame, type SavedGame } from '../lib/history'
import { reviewGame, type ReviewResult } from '../lib/review'
import { tr } from '@/shared/i18n'

export type ReviewState =
  | { status: 'idle' }
  | { status: 'running'; done: number; total: number }
  | { status: 'done'; result: ReviewResult }
  | { status: 'error'; message: string }

export function useGameReview(onSaved?: (game: SavedGame) => void) {
  const [state, setState] = useState<ReviewState>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)
  const engine = useRef<Engine | null>(null)
  const saved = useRef(onSaved)
  saved.current = onSaved

  const start = useCallback(async (pgn: string, depth: number) => {
    controller.current?.abort()
    const mine = new AbortController()
    controller.current = mine
    const isCurrent = () => controller.current === mine
    setState({ status: 'running', done: 0, total: 0 })
    try {
      engine.current ??= await createBrowserEngine()
      // Gagal memuat data bukaan tidak boleh menggagalkan review: lanjut tanpa label Book dan badge.
      const eco = await loadEco().catch(() => null)
      const result = await reviewGame({
        pgn,
        engine: engine.current,
        depth,
        signal: mine.signal,
        isBook: eco?.isBookPosition,
        identify: eco?.identify,
        beforeEach: whenVisible,
        onProgress: (done, total) => isCurrent() && setState({ status: 'running', done, total }),
      })
      if (isCurrent()) {
        setState({ status: 'done', result })
        const store = browserStorage()
        if (store) {
          const game = makeSavedGame(pgn, depth, result)
          // Gagal simpan, atau gagal mencatat laporan, tidak boleh mengganggu review.
          if (saveGame(store, game)) {
            try { saved.current?.(game) } catch { /* abaikan */ }
          }
        }
      }
    } catch (e) {
      if (!isCurrent()) return // sudah digantikan analisis lain
      if (mine.signal.aborted || (e as Error).name === 'AbortError') setState({ status: 'idle' })
      else setState({ status: 'error', message: e instanceof Error ? e.message : tr('Analisis gagal') })
    }
  }, [])

  /** Menganalisis satu posisi bebas (variasi buatan pengguna) dengan engine yang sama. */
  const analyze = useCallback(async (fen: string, depth: number): Promise<PositionEval> => {
    engine.current ??= await createBrowserEngine()
    return engine.current.analyze({ fen, depth, multiPv: 1 })
  }, [])

  const cancel = useCallback(() => controller.current?.abort(), [])

  /** Menampilkan hasil tersimpan: tanpa engine, tanpa menyimpan ulang. */
  const show = useCallback((result: ReviewResult) => {
    controller.current?.abort()
    controller.current = null // analisis yang sedang jalan dianggap usang dan tidak mengubah state lagi
    setState({ status: 'done', result })
  }, [])

  useEffect(
    () => () => {
      controller.current?.abort()
      engine.current?.dispose()
    },
    [],
  )

  return { state, start, cancel, show, analyze }
}
