import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames, removeGame, type SavedGame } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'

const fmtAcc = (a: number | null) => (a === null ? '–' : a.toFixed(1))
const fmtResult = (r: string) => (r === '1/2-1/2' ? '½' : r.replace('-', '–'))
/** Warna chip mengikuti warna bidak yang menang; tanpa tahu sisi pemain, tidak ada "menang/kalah". */
const resultKind = (r: string) => (r === '1-0' ? 'white' : r === '0-1' ? 'black' : 'draw')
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
    <section aria-labelledby="recent-title" className="recent">
      <h2 id="recent-title">Game terakhir</h2>
      {games.length === 0 ? (
        <div className="recent-empty">
          <p><strong>Belum ada game.</strong> Hasil review tersimpan di sini, sampai 10 game.</p>
          <Button asChild><Link to="/review">Tempel PGN</Link></Button>
        </div>
      ) : (
        <ul className="recent-list">
          {games.map((g) => (
            <li key={g.id} className="recent-item">
              <Link to="/review" search={{ game: g.id }} className="recent-link">
                <span className={`res res-${resultKind(g.summary.result)}`}>{fmtResult(g.summary.result)}</span>
                <span className="recent-main">
                  <strong>{g.summary.white} vs {g.summary.black}</strong>
                  <span>{g.summary.opening?.name ?? 'Bukaan tidak dikenal'} · {fmtDate(g.savedAt)}</span>
                </span>
                <span className="acc acc-white"><b>{fmtAcc(g.summary.accuracy.white)}</b><small>putih</small></span>
                <span className="acc"><b>{fmtAcc(g.summary.accuracy.black)}</b><small>hitam</small></span>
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
