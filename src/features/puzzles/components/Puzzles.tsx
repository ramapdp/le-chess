import { useEffect, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { loadPuzzleDb, type PuzzleDb } from '../lib/lichess'
import { OwnMistakes } from './OwnMistakes'
import { Rated } from './Rated'
import { Rush } from './Rush'

const MODES = [
  { id: 'rated', label: 'Puzzle' },
  { id: 'rush', label: 'Rush' },
  { id: 'own', label: 'Kesalahanku' },
] as const
type Mode = (typeof MODES)[number]['id']

export function Puzzles() {
  const [mode, setMode] = useState<Mode>('rated')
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
    <main className="page">
      <h1>Puzzle</h1>
      <div className="chips" role="tablist" aria-label="Mode puzzle">
        {MODES.map((m) => (
          <Button key={m.id} role="tab" aria-selected={mode === m.id} variant={mode === m.id ? 'default' : 'outline'} onClick={() => setMode(m.id)}>
            {m.label}
          </Button>
        ))}
      </div>
      {mode === 'own' ? <OwnMistakes />
        : failed ? (
          <div className="panel">
            <p role="alert" className="error">Database puzzle gagal dimuat.</p>
            <div><Button onClick={() => setAttempt((a) => a + 1)}>Coba lagi</Button></div>
          </div>
        )
        : !db ? <p>Memuat puzzle…</p>
        : mode === 'rated' ? <Rated db={db} /> : <Rush db={db} />}
    </main>
  )
}
