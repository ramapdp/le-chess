import { useEffect, useRef, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { browserStorage } from '../lib/history'
import { fetchGames as fetchChesscom } from '../lib/chesscom'
import { ImportError, USER_KEYS, type ImportedGame, type ImportErrorCode } from '../lib/importTypes'
import { fetchGames as fetchLichess } from '../lib/lichess'
import { errorBox, field, panel, row } from '@/shared/lib/ui'
import { displayName, locale, tr } from '@/shared/i18n'
import { KnightLoader } from '@/shared/components/KnightLoader'

type Source = 'lichess' | 'chesscom'

const SOURCE_KEY = 'le-chess:import-source'
const SOURCES: Record<Source, { label: string; userKey: string; fetch: typeof fetchLichess }> = {
  lichess: { label: 'Lichess', userKey: USER_KEYS.lichess, fetch: fetchLichess },
  chesscom: { label: 'Chess.com', userKey: USER_KEYS.chesscom, fetch: fetchChesscom },
}

const message = (code: ImportErrorCode | 'empty', site: string) => tr(({
  invalid: 'Username tidak valid (2–30 karakter: huruf, angka, _, -).',
  'not-found': 'Pengguna tidak ditemukan di {site}.',
  'rate-limit': 'Terlalu banyak permintaan ke {site}, coba lagi sebentar lagi.',
  network: 'Gagal terhubung ke {site}.',
  empty: 'Tidak ada game standar untuk pengguna ini.',
} as const)[code], { site })

const read = (key: string) => { try { return browserStorage()?.getItem(key) ?? '' } catch { return '' } }
const write = (key: string, value: string) => { try { browserStorage()?.setItem(key, value) } catch { /* kuota atau mode privat */ } }

const who = (name: string, rating?: number) => (rating ? `${displayName(name)} (${rating})` : displayName(name))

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
    <section className={panel} aria-label={tr('Import game')}>
      <div className={row} role="group" aria-label={tr('Sumber game')}>
        {(Object.keys(SOURCES) as Source[]).map((k) => (
          <Button key={k} type="button" size="sm" variant={k === source ? 'selected' : 'outline'} aria-pressed={k === source} disabled={disabled} onClick={() => choose(k)}>
            {SOURCES[k].label}
          </Button>
        ))}
      </div>
      <form className={row} onSubmit={(e) => { e.preventDefault(); load() }}>
        <label htmlFor="import-user">{tr('Username')}</label>
        <input id="import-user" className={field} value={user} maxLength={30} autoComplete="off" placeholder={tr('username')} onChange={(e) => setUser(e.target.value)} disabled={loading || disabled} />
        <Button type="submit" disabled={loading || disabled || !user.trim()}>{loading ? <><KnightLoader />{tr('Memuat…')}</> : tr('Ambil')}</Button>
      </form>
      {error && <p role="alert" className={errorBox}>{message(error, SOURCES[source].label)}</p>}
      {games && games.length > 0 && (
        <ul className="grid max-h-72 gap-[.4rem] overflow-y-auto">
          {games.map((g) => (
            <li key={g.id}>
              <button type="button" className="flex w-full cursor-pointer flex-wrap justify-between gap-x-4 gap-y-1 rounded-sm border-2 border-line bg-paper px-3 py-[.55rem] text-left text-ink focus-visible:bg-soft enabled:hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled} onClick={() => onPick(g.pgn)}>
                <span>{who(g.white, g.whiteRating)} vs {who(g.black, g.blackRating)}</span>
                <span className="font-mono">{g.result} · {g.speed} · {new Date(g.createdAt).toLocaleDateString(locale())}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
