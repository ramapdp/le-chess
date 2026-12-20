import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Download, Upload } from 'lucide-react'
import { browserStorage, KIND_LABEL, listGames } from '@/features/game-review'
import { loadEcoLines, type EcoLine } from '@/features/opening-trainer'
import { Button } from '@/shared/components/ui/button'
import { card, errorBox, page, panel, row, surface } from '@/shared/lib/ui'
import { cn } from '@/shared/lib/utils'
import { PHASE_LABEL } from '@/shared/lib/phase'
import { exportBackup, importBackup } from '../lib/backup'
import { ensureDigests, loadDigests, makeDigest } from '../lib/digest'
import { loadUsernames } from '../lib/identity'
import { buildReport, findExitLine, type KindTrend, type Report, type Weakness } from '../lib/weakness'
import { tr } from '@/shared/i18n'

const pct = (x: number) => `${Math.round(x * 100)}%`
const pct1 = (x: number) => `${(x * 100).toFixed(1)}%`
const trendText = (t: KindTrend) =>
  tr('{before} → {recent} dalam 10 game terakhir {trend}', {
    before: pct1(t.before), recent: pct1(t.recent),
    trend: tr(t.recent < t.before ? '↓ membaik' : t.recent > t.before ? '↑ memburuk' : '→ sama'),
  })

function Item({ w, lines }: { w: Weakness; lines: EcoLine[] | null }) {
  if (w.kind === 'phase') {
    return (
      <section className={panel}>
        <p><strong>{tr(PHASE_LABEL[w.phase])}</strong>: {tr('{rate} langkahmu salah (rata-rata {avg}).', { rate: pct(w.rate), avg: pct(w.baseline) })}</p>
        <div><Button asChild><Link to="/puzzle" search={{ mode: 'own', phase: w.phase }}>{tr('Latih kesalahan fase ini')}</Link></Button></div>
      </section>
    )
  }
  if (w.kind === 'mistake') {
    return (
      <section className={panel}>
        <p>
          <strong>{tr(KIND_LABEL[w.mistake])}</strong>: {tr('{rate} langkahmu salah di kategori ini ({count} kali; rata-rata kategori {avg}).', { rate: pct1(w.rate), count: w.count, avg: pct1(w.baseline) })}
        </p>
        {w.trend && <p>{trendText(w.trend)}</p>}
        <div><Button asChild><Link to="/puzzle" search={{ mode: 'own', kind: w.mistake }}>{tr('Latih kategori ini')}</Link></Button></div>
      </section>
    )
  }
  const line = lines && w.exitPly ? findExitLine(lines, w.exitSan) : null
  return (
    <section className={panel}>
      <p>
        <strong>{w.family}</strong> {tr('sebagai {side}: {games} game, skor {score}', { side: w.color === 'w' ? tr('Putih') : tr('Hitam'), games: w.games, score: pct(w.score) })}
        {w.exitPly ? tr(', keluar teori di ply {ply}', { ply: w.exitPly }) : ''}.
      </p>
      {line && (
        <div>
          <Button asChild>
            <Link to="/coaching/opening" search={{ line: line.id, color: w.color, stop: w.exitPly ?? undefined }}>{tr('Latih sampai titik keluar')}</Link>
          </Button>
        </div>
      )}
    </section>
  )
}

/** Satu halaman sempit: daftar dan batang tetap mudah dipindai di layar lebar. */
const shell = cn(page, 'max-w-[760px]')

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse gap-1 px-2 py-3 text-center">
      <dt className="text-xs leading-tight font-bold opacity-75">{label}</dt>
      <dd className="m-0 text-[length:clamp(1.6rem,6vw,2.4rem)] leading-none font-black tracking-[-.04em]">{value}</dd>
    </div>
  )
}

/** Kesalahan per jenis: batang dibandingkan jenis terbanyak; baris yang ada isinya membuka latihannya. */
function Kinds({ kinds }: { kinds: Report['kinds'] }) {
  const sorted = [...kinds].sort((a, b) => b.count - a.count)
  const max = Math.max(1, sorted[0]?.count ?? 0)
  const line = 'grid grid-cols-[1fr_auto_1.25rem] items-center gap-x-3 gap-y-1.5 px-4 py-3'
  return (
    <section className={card} aria-labelledby="kinds-title">
      <header className="grid gap-1 px-4 pt-4 pb-2">
        <h2 id="kinds-title" className="text-xl font-black tracking-[-.02em]">{tr('Rincian kategori')}</h2>
        <p className="text-[.9rem] font-medium">{tr('Pilih jenis kesalahan untuk melatihnya.')}</p>
      </header>
      <ul>
        {sorted.map((s) => {
          const body = (
            <>
              <strong>{tr(KIND_LABEL[s.kind])}</strong>
              <span className="text-right text-[.85rem] font-medium tabular-nums">
                <b className="mr-2 text-lg font-black">{s.count}</b>
                {tr('{rate} dari langkahmu', { rate: pct1(s.rate) })}
              </span>
              {s.count > 0 ? <ChevronRight size={20} strokeWidth={2.5} aria-hidden="true" /> : <span />}
              <span className="col-span-3 h-2.5 overflow-hidden rounded-full bg-side" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${(s.count / max) * 100}%` }} />
              </span>
            </>
          )
          return (
            <li key={s.kind} className="border-t-2 border-line">
              {s.count > 0
                ? <Link to="/puzzle" search={{ mode: 'own', kind: s.kind }} className={`${line} text-ink hover:bg-soft focus-visible:-outline-offset-4`}>{body}</Link>
                : <div className={`${line} opacity-55`}>{body}</div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function Laporan() {
  const [data, setData] = useState<{ report: Report; skipped: number; saved: number } | null>(null)
  const [lines, setLines] = useState<EcoLine[] | null>(null)
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)

  const refresh = useCallback(() => {
    const kv = browserStorage()
    if (!kv) {
      setData({ report: buildReport([]), skipped: 0, saved: 0 })
      return
    }
    const games = listGames(kv)
    const names = loadUsernames(kv)
    ensureDigests(kv, games, names)
    setData({
      report: buildReport(loadDigests(kv)),
      skipped: games.filter((g) => makeDigest(g, names) === null).length,
      saved: games.length,
    })
  }, [])

  useEffect(() => {
    refresh()
    // Data ECO gagal dimuat: temuan tetap tampil, hanya tombol latihan opening yang hilang.
    loadEcoLines().then(setLines, () => setLines(null))
  }, [refresh])

  const download = () => {
    const kv = browserStorage()
    if (!kv) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportBackup(kv))], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'le-chess-cadangan.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const upload = async (file: File | undefined) => {
    const kv = browserStorage()
    if (!file || !kv) return
    const r = importBackup(kv, await file.text())
    setNote(r.ok
      ? { text: tr('Cadangan digabung: {digests} catatan, {cards} puzzle, {games} game.', { digests: r.digests, cards: r.cards, games: r.games }), error: false }
      : { text: r.error, error: true })
    if (r.ok) refresh()
  }

  if (!data) return <main className={shell}><h1>{tr('Laporan')}</h1></main>
  const { report, skipped, saved } = data

  const stats = [
    { value: String(report.games), label: tr('Game dihitung') },
    ...(report.accuracy !== null ? [{ value: `${Math.round(report.accuracy)}%`, label: tr('Akurasi rata-rata') }] : []),
    ...(report.trend !== null ? [{ value: `${report.trend >= 0 ? '+' : ''}${report.trend.toFixed(1)}`, label: tr('Dibanding 10 game sebelumnya') }] : []),
  ]

  return (
    <main className={shell}>
      <h1>{tr('Laporan')}</h1>
      <div className="grid gap-2">
        <dl className={cn(surface, 'm-0 grid auto-cols-fr grid-flow-col divide-x-2 divide-line bg-white')}>
          {stats.map((s) => <Stat key={s.label} {...s} />)}
        </dl>
        {skipped > 0 && <p className="text-[.85rem] font-medium">{tr('{skipped} dari {saved} game tersimpan tidak dihitung: username tidak cocok atau game belum selesai.', { skipped, saved })}</p>}
      </div>

      {report.need > 0 ? (
        <div className={panel}>
          <p><strong>{tr('Butuh {n} game lagi.', { n: report.need })}</strong> {tr('Laporan baru bermakna setelah 5 game yang kamu mainkan direview. Isi username di import Lichess atau Chess.com supaya aplikasi tahu sisi mana milikmu.')}</p>
          <div><Button asChild><Link to="/review">{tr('Review game')}</Link></Button></div>
        </div>
      ) : report.weaknesses.length === 0 ? (
        <div className={panel}><p><strong>{tr('Belum ada kelemahan yang menonjol.')}</strong> {tr('Terus review game; laporan memperbarui diri.')}</p></div>
      ) : (
        report.weaknesses.map((w, i) => <Item key={i} w={w} lines={lines} />)
      )}

      {report.need === 0 && report.kindNeed > 0 && (
        <p>{tr('Analisis kategori kesalahan butuh {n} game lagi yang direview.', { n: report.kindNeed })}</p>
      )}

      {report.improved.length > 0 && (
        <section className={panel}>
          <p><strong>{tr('Membaik')}</strong></p>
          <ul>
            {report.improved.map((s) => (
              <li key={s.kind}>{tr(KIND_LABEL[s.kind])}: {s.trend && trendText(s.trend)}</li>
            ))}
          </ul>
        </section>
      )}

      {report.kinds.length > 0 && <Kinds kinds={report.kinds} />}

      <section className="mt-4 grid gap-3 border-t-2 border-line pt-4" aria-labelledby="backup-title">
        <div className="grid gap-1">
          <h2 id="backup-title" className="text-base font-black">{tr('Cadangan')}</h2>
          <p className="text-[.85rem] font-medium">{tr('Data disimpan di browser ini. Unduh cadangan sebelum membersihkan browser, atau untuk pindah perangkat.')}</p>
        </div>
        <div className={row}>
          <Button variant="outline" onClick={download}><Download aria-hidden="true" />{tr('Ekspor JSON')}</Button>
          <Button variant="outline" asChild>
            <label className={cn('cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accent')}>
              <Upload aria-hidden="true" />{tr('Impor JSON')}
              <input className="sr-only" type="file" accept="application/json,.json" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          </Button>
        </div>
        {note && <p role={note.error ? 'alert' : 'status'} className={note.error ? errorBox : 'font-bold'}>{note.text}</p>}
      </section>
    </main>
  )
}
