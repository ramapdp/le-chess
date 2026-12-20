import { useEffect, useMemo, useRef } from 'react'
import type { EngineHandle } from '@/features/opening-trainer'
import { createBrowserEngine } from '@/shared/engine/browser'
import type { Engine } from '@/shared/engine/engine'

/** Engine malas-dibuat yang dibuang saat komponen dilepas; bentuknya sama dengan yang dipakai TrainingSession. */
export function useEngineHandle(): EngineHandle {
  const engine = useRef<Engine | null>(null)
  const pending = useRef<Promise<Engine> | null>(null)
  useEffect(() => () => { engine.current?.dispose(); engine.current = null }, [])
  return useMemo<EngineHandle>(
    () => ({
      get() {
        if (engine.current) return Promise.resolve(engine.current)
        pending.current ??= createBrowserEngine()
          .then((e) => (engine.current = e))
          .finally(() => { pending.current = null })
        return pending.current
      },
      stop: () => engine.current?.stop(),
      reset() { engine.current?.dispose(); engine.current = null },
    }),
    [],
  )
}
