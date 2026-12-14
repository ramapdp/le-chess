import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'
import { PHASE_LABEL, type Phase } from '@/shared/lib/phase'
import { DAY_MS, dueCards, ensureDeck, grade, loadDeck, nextDue, saveDeck, toPuzzle, type Card } from '../lib/leitner'
import { applyResult, loadStats, saveStats, START_STATS } from '../lib/puzzles'
import { Solver } from './Solver'
import { StatsPanel } from './StatsPanel'

/** Puzzle dari langkah salah di game yang sudah kamu review, dijadwalkan ulang dengan kotak Leitner. */
export function OwnMistakes({ phase }: { phase?: Phase }) {
  const [deck, setDeck] = useState<Card[] | null>(null)
  // Antrean sesi (id kartu). Kartu yang gagal ditambahkan ke ujung supaya dicoba lagi hari ini.
  const [queue, setQueue] = useState<string[]>([])
  const [stats, setStats] = useState(START_STATS)
  const [i, setI] = useState(0)

  useEffect(() => {
    const kv = browserStorage()
    if (!kv) {
      setDeck([])
      return
    }
    const now = Date.now()
    ensureDeck(kv, listGames(kv), now)
    const d = loadDeck(kv)
    setDeck(d)
    setQueue(dueCards(d, now, phase).map((c) => c.id))
    setStats(loadStats(kv, 'game'))
    setI(0)
  }, [phase])

  if (deck === null) return null
  const card = deck.find((c) => c.id === queue[i])
  if (!card) {
    const upcoming = nextDue(deck, Date.now())
    const days = upcoming === null ? null : Math.max(1, Math.ceil((upcoming - Date.now()) / DAY_MS))
    const title = deck.length === 0
      ? 'Belum ada puzzle.'
      : queue.length === 0
        ? `Tidak ada puzzle jatuh tempo${phase ? ` di fase ${PHASE_LABEL[phase].toLowerCase()}` : ''}.`
        : 'Semua puzzle hari ini selesai.'
    return (
      <div className="panel">
        <p>
          <strong>{title}</strong>{' '}
          {deck.length === 0 ? 'Puzzle dibuat dari langkah salah di game yang sudah kamu review.' : days ? `Berikutnya ${days} hari lagi.` : ''}
        </p>
        <div className="row">
          <Button asChild><Link to="/review">Review game</Link></Button>
          {phase && <Button asChild variant="outline"><Link to="/puzzle" search={{ mode: 'own' }}>Semua fase</Link></Button>}
        </div>
      </div>
    )
  }

  const onScore = (clean: boolean) => {
    const updated = grade(card, clean, Date.now())
    const next = deck.map((c) => (c.id === card.id ? updated : c))
    setDeck(next)
    if (!clean) setQueue((q) => [...q, card.id])
    const s = applyResult(stats, card.rating, clean)
    setStats(s)
    const kv = browserStorage()
    if (kv) {
      saveDeck(kv, next)
      saveStats(kv, 'game', s)
    }
  }
  return (
    <Solver
      key={`${card.id}-${i}`}
      puzzle={toPuzzle(card)}
      top={<><StatsPanel stats={stats} /><p>Puzzle {i + 1} dari {queue.length}{phase ? ` · ${PHASE_LABEL[phase]}` : ''}</p></>}
      onScore={onScore}
      onNext={() => setI(i + 1)}
      nextLabel={i + 1 < queue.length ? 'Puzzle berikutnya' : 'Selesai'}
    />
  )
}
