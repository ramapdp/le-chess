import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames, removeGame, type SavedGame } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'
import { control, press } from '@/shared/lib/ui'
import { displayName, locale, tr } from '@/shared/i18n'

const fmtAcc = (a: number | null) => (a === null ? '–' : a.toFixed(1))
const fmtResult = (r: string) => (r === '1/2-1/2' ? '½' : r.replace('-', '–'))
/** Warna chip mengikuti warna bidak yang menang; tanpa tahu sisi pemain, tidak ada "menang/kalah". */
const resultKind = (r: string) => (r === '1-0' ? 'bg-white' : r === '0-1' ? 'bg-ink text-white' : 'bg-gray-200')
const fmtDate = (t: number) => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })

const acc = 'text-center leading-none'
const accNum = 'text-[1.35rem] font-black tracking-[-.03em]'
const accLabel = 'mt-[.2rem] text-[.7rem] opacity-70'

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
    <section aria-labelledby="recent-title" className="grid gap-3">
      <h2 id="recent-title" className="text-[1.6rem] font-black tracking-[-.03em]">{tr('Game terakhir')}</h2>
      {games.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-sm border-2 border-dashed border-line bg-white p-[1.1rem] text-ink">
          <p className="max-w-sm"><strong>{tr('Belum ada game.')}</strong> {tr('Hasil review tersimpan di sini, sampai 10 game. Mulai dengan menempel PGN di atas.')}</p>
        </div>
      ) : (
        <ul className="grid gap-3 pb-[3px]">
          {games.map((g) => (
            <li key={g.id} className="flex items-center gap-[.6rem]">
              <Link to="/review" search={{ game: g.id }} className={`${control} ${press} grid min-h-11 min-w-0 flex-1 grid-cols-[3.5rem_1fr_auto] items-center gap-x-[.9rem] gap-y-1 bg-white py-2 pr-3 pl-2 text-ink hover:bg-soft sm:grid-cols-[3.5rem_1fr_4.5rem_4.5rem]`}>
                <span className={`grid h-[2.6rem] place-items-center rounded-xs border-2 border-line font-mono text-[.9rem] font-black ${resultKind(g.summary.result)}`}>{fmtResult(g.summary.result)}</span>
                <span className="grid min-w-0">
                  <strong>{displayName(g.summary.white)} vs {displayName(g.summary.black)}</strong>
                  <span className="text-[.8rem] opacity-75">{g.summary.opening?.name ?? tr('Bukaan tidak dikenal')} · {fmtDate(g.savedAt)}</span>
                </span>
                <span className={`${acc} hidden sm:grid`}><b className={accNum}>{fmtAcc(g.summary.accuracy.white)}</b><small className={accLabel}>{tr('putih')}</small></span>
                <span className={`${acc} grid`}><b className={accNum}>{fmtAcc(g.summary.accuracy.black)}</b><small className={accLabel}>{tr('hitam')}</small></span>
              </Link>
              <Button
                variant="outline"
                size="icon"
                aria-label={tr('Hapus {name}', { name: `${displayName(g.summary.white)} vs ${displayName(g.summary.black)}` })}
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
