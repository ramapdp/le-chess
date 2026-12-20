import { useEffect, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { Select } from '@/shared/components/ui/select'
import { chips, errorBox, fullPage, panel } from '@/shared/lib/ui'
import { cn } from '@/shared/lib/utils'
import type { Kind } from '@/features/game-review'
import type { Phase } from '@/shared/lib/phase'
import { loadPuzzleDb, type PuzzleDb } from '../lib/lichess'
import { OwnMistakes } from './OwnMistakes'
import { Rated } from './Rated'
import { Rush } from './Rush'
import { PageLoader } from '@/shared/components/KnightLoader'
import { tr } from '@/shared/i18n'

const MODES = [
  { id: 'rated', label: 'Puzzle' },
  { id: 'rush', label: 'Rush' },
  { id: 'own', label: 'Kesalahanku' },
] as const
export type Mode = (typeof MODES)[number]['id']

export function Puzzles({ mode: initial, phase, kind }: { mode?: Mode; phase?: Phase; kind?: Kind }) {
  const [mode, setMode] = useState<Mode>(initial ?? 'rated')
  const [db, setDb] = useState<PuzzleDb | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    setFailed(false)
    loadPuzzleDb().then((d) => live && setDb(d), () => live && setFailed(true))
    return () => { live = false }
  }, [attempt])

  return (
    <main className={fullPage}>
      <h1 className="sr-only">{tr('Puzzle')}</h1>
      {/* Ponsel: dropdown; layar lebih lebar: tab. */}
      <div className="dock:hidden">
        <Select options={Object.fromEntries(MODES.map((m) => [m.id, tr(m.label)])) as Record<Mode, string>} value={mode} onChange={setMode} aria-label={tr('Mode puzzle')} />
      </div>
      <div className={cn(chips, 'max-dock:hidden')} role="tablist" aria-label={tr('Mode puzzle')}>
        {MODES.map((m) => (
          <Button key={m.id} role="tab" aria-selected={mode === m.id} variant={mode === m.id ? 'selected' : 'outline'} onClick={() => setMode(m.id)}>
            {tr(m.label)}
          </Button>
        ))}
      </div>
      {mode === 'own' ? <OwnMistakes phase={phase} kind={kind} />
        : failed ? (
          <div className={panel}>
            <p role="alert" className={errorBox}>{tr('Database puzzle gagal dimuat.')}</p>
            <div><Button onClick={() => setAttempt((a) => a + 1)}>{tr('Coba lagi')}</Button></div>
          </div>
        )
        : !db ? <PageLoader label={tr('Memuat puzzle…')} />
        : mode === 'rated' ? <Rated db={db} /> : <Rush db={db} />}
    </main>
  )
}
