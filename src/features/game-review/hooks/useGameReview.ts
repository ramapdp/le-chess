import { useCallback, useEffect, useRef, useState } from 'react'
import { createBrowserEngine } from '@/shared/engine/browser'
import type { Engine } from '@/shared/engine/engine'
import { whenVisible } from '@/shared/lib/visibility'
import { reviewGame, type ReviewResult } from '../lib/review'

export type ReviewState =
  | { status: 'idle' }
  | { status: 'running'; done: number; total: number }
  | { status: 'done'; result: ReviewResult }
  | { status: 'error'; message: string }

export function useGameReview() {
  const [state, setState] = useState<ReviewState>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)
  const engine = useRef<Engine | null>(null)

  const start = useCallback(async (pgn: string, depth: number) => {
    controller.current?.abort()
    const mine = new AbortController()
    controller.current = mine
    const isCurrent = () => controller.current === mine
    setState({ status: 'running', done: 0, total: 0 })
    try {
      engine.current ??= await createBrowserEngine()
      const result = await reviewGame({
        pgn,
        engine: engine.current,
        depth,
        signal: mine.signal,
        beforeEach: whenVisible,
        onProgress: (done, total) => isCurrent() && setState({ status: 'running', done, total }),
      })
      if (isCurrent()) setState({ status: 'done', result })
    } catch (e) {
      if (!isCurrent()) return // sudah digantikan analisis lain
      if (mine.signal.aborted || (e as Error).name === 'AbortError') setState({ status: 'idle' })
      else setState({ status: 'error', message: e instanceof Error ? e.message : 'Analisis gagal' })
    }
  }, [])

  const cancel = useCallback(() => controller.current?.abort(), [])

  useEffect(
    () => () => {
      controller.current?.abort()
      engine.current?.dispose()
    },
    [],
  )

  return { state, start, cancel }
}
