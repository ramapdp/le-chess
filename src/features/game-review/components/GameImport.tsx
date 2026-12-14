import { useEffect, useRef, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { browserStorage } from '../lib/history'
import { fetchGames as fetchChesscom } from '../lib/chesscom'
import { ImportError, type ImportedGame, type ImportErrorCode } from '../lib/importTypes'
import { fetchGames as fetchLichess } from '../lib/lichess'

type Source = 'lichess' | 'chesscom'

const SOURCE_KEY = 'le-chess:import-source'
const SOURCES: Record<Source, { label: string; userKey: string; fetch: typeof fetchLichess }> = {
  lichess: { label: 'Lichess', userKey: 'le-chess:lichess-user', fetch: fetchLichess },
  chesscom: { label: 'Chess.com', userKey: 'le-chess:chesscom-user', fetch: fetchChesscom },
}

const message = (code: ImportErrorCode | 'empty', label: string) => ({
  invalid: 'Username tidak valid (2–30 karakter: huruf, angka, _, -).',
  'not-found': `Pengguna tidak ditemukan di ${label}.`,
  'rate-limit': `Terlalu banyak permintaan ke ${label}, coba lagi sebentar lagi.`,
  network: `Gagal terhubung ke ${label}.`,
  empty: 'Tidak ada game standar untuk pengguna ini.',
})[code]

const read = (key: string) => { try { return browserStorage()?.getItem(key) ?? '' } catch { return '' } }
const write = (key: string, value: string) => { try { browserStorage()?.setItem(key, value) } catch { /* kuota atau mode privat */ } }

const who = (name: string, rating?: number) => (rating ? `${name} (${rating})` : name)

export function GameImport({ onPick, disabled }: { onPick: (pgn: string) => void; disabled?: boolean }) {
  const [source, setSource] = useState<Source>('lichess')
  const [user, setUser] = useState('')
  const [games, setGames] = useState<ImportedGame[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<ImportErrorCode | 'empty' | null>(null)
  const abort = useRef<AbortController | null>(null)

  // Dibaca setelah mount agar HTML awal sama di semua klien.
  useEffect(() => { if (read(SOURCE_KEY) === 'chesscom') setSource('chesscom') }, [])
  useEffect(() => setUser(read(SOURCES[source].userKey)), [source])
  useEffect(() => () => abort.current?.abort(), [])

  function choose(next: Source) {
    if (next === source) return
    abort.current?.abort()
    setLoading(false)
    setGames(null)
    setError(null)
    setSource(next)
    write(SOURCE_KEY, next)
  }

  async function load() {
    abort.current?.abort()
    const ctl = (abort.current = new AbortController())
    const src = SOURCES[source]
    const name = user.trim()
    setLoading(true)
    setError(null)
    try {
      const list = await src.fetch(name, ctl.signal)
      setGames(list)
      if (!list.length) setError('empty')
      write(src.userKey, name)
    } catch (e) {
      if (ctl.signal.aborted) return
      setGames(null)
      setError(e instanceof ImportError ? e.code : 'network')
    } finally {
      if (!ctl.signal.aborted) setLoading(false)
    }
  }

  return (
    <section className="panel" aria-label="Import game">
      <div className="row" role="group" aria-label="Sumber game">
        {(Object.keys(SOURCES) as Source[]).map((k) => (
          <Button key={k} type="button" size="sm" variant={k === source ? 'default' : 'outline'} aria-pressed={k === source} disabled={disabled} onClick={() => choose(k)}>
            {SOURCES[k].label}
          </Button>
        ))}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); load() }}>
        <label htmlFor="import-user">Username</label>
        <input id="import-user" value={user} maxLength={30} autoComplete="off" placeholder="username" onChange={(e) => setUser(e.target.value)} disabled={loading || disabled} />
        <Button type="submit" variant="outline" disabled={loading || disabled || !user.trim()}>{loading ? 'Memuat…' : 'Ambil'}</Button>
      </form>
      {error && <p role="alert" className="error">{message(error, SOURCES[source].label)}</p>}
      {games && games.length > 0 && (
        <ul className="lichess-list">
          {games.map((g) => (
            <li key={g.id}>
              <button type="button" disabled={disabled} onClick={() => onPick(g.pgn)}>
                <span>{who(g.white, g.whiteRating)} vs {who(g.black, g.blackRating)}</span>
                <span className="mono">{g.result} · {g.speed} · {new Date(g.createdAt).toLocaleDateString('id-ID')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
