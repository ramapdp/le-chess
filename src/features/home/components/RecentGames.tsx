import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames, removeGame, type SavedGame } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'

const fmtAcc = (a: number | null) => (a === null ? '–' : a.toFixed(1))
const fmtDate = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

export function RecentGames() {
  // null = belum dibaca. localStorage hanya ada di klien, jadi dibaca setelah mount.
  const [games, setGames] = useState<SavedGame[] | null>(null)
  useEffect(() => {
    const store = browserStorage()
    setGames(store ? listGames(store) : [])
  }, [])

  const remove = (id: string) => {
    const store = browserStorage()
    if (!store) return
    removeGame(store, id)
    setGames(listGames(store))
  }

  if (games === null) return null
  return (
    <section aria-label="Game terakhir" className="recent">
      <h2>Game terakhir</h2>
      {games.length === 0 ? (
        <p>Belum ada game. Mulai dari Review game.</p>
      ) : (
        <ul className="recent-list">
          {games.map((g) => (
            <li key={g.id} className="recent-item">
              <Link to="/review" search={{ game: g.id }} className="recent-link">
                <strong>{g.summary.white} vs {g.summary.black}</strong>
                <span className="mono">{g.summary.result}</span>
                <span>{g.summary.opening?.name ?? 'Bukaan tidak dikenal'}</span>
                <span className="mono">{fmtAcc(g.summary.accuracy.white)} / {fmtAcc(g.summary.accuracy.black)}</span>
                <span>{fmtDate(g.savedAt)}</span>
              </Link>
              <Button
                variant="outline"
                size="icon"
                aria-label={`Hapus ${g.summary.white} vs ${g.summary.black}`}
                onClick={() => remove(g.id)}
              >
                ✕
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
