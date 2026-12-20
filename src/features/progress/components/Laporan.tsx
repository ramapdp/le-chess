import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, KIND_LABEL, listGames } from '@/features/game-review'
import { loadEcoLines, type EcoLine } from '@/features/opening-trainer'
import { Button } from '@/shared/components/ui/button'
import { errorBox, field, page, panel, row } from '@/shared/lib/ui'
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

  if (!data) return <main className={page}><h1>{tr('Laporan')}</h1></main>
  const { report, skipped, saved } = data

  return (
    <main className={page}>
      <h1>{tr('Laporan')}</h1>
      <p>
        {tr('{n} game dihitung', { n: report.games })}
        {report.accuracy !== null ? tr(', akurasi rata-rata {n}%', { n: Math.round(report.accuracy) }) : ''}
        {report.trend !== null ? ` ${tr('({n} dibanding 10 game sebelumnya)', { n: `${report.trend >= 0 ? '+' : ''}${report.trend.toFixed(1)}` })}` : ''}.
        {skipped > 0 ? ` ${tr('{skipped} dari {saved} game tersimpan tidak dihitung: username tidak cocok atau game belum selesai.', { skipped, saved })}` : ''}
      </p>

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

      {report.kinds.length > 0 && (
        <details className={panel}>
          <summary>{tr('Rincian kategori')}</summary>
          <ul>
            {report.kinds.map((s) => (
              <li key={s.kind}>{tr(KIND_LABEL[s.kind])}: {tr('{count} kesalahan ({rate} dari langkahmu)', { count: s.count, rate: pct1(s.rate) })}</li>
            ))}
          </ul>
        </details>
      )}

      <div className={panel}>
        <p><strong>{tr('Cadangan')}</strong>: {tr('data disimpan di browser ini. Unduh cadangan sebelum membersihkan browser, atau untuk pindah perangkat.')}</p>
        <div className={row}>
          <Button variant="outline" onClick={download}>{tr('Ekspor JSON')}</Button>
          <label className={row}>
            <span>{tr('Impor JSON')}</span>
            <input className={field} type="file" accept="application/json,.json" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>
        {note && <p role={note.error ? 'alert' : 'status'} className={note.error ? errorBox : undefined}>{note.text}</p>}
      </div>
    </main>
  )
}
