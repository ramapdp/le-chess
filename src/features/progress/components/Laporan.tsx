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

const pct = (x: number) => `${Math.round(x * 100)}%`
const pct1 = (x: number) => `${(x * 100).toFixed(1)}%`
const trendText = (t: KindTrend) =>
  `${pct1(t.before)} → ${pct1(t.recent)} dalam 10 game terakhir ${t.recent < t.before ? '↓ membaik' : t.recent > t.before ? '↑ memburuk' : '→ sama'}`

function Item({ w, lines }: { w: Weakness; lines: EcoLine[] | null }) {
  if (w.kind === 'phase') {
    return (
      <section className={panel}>
        <p><strong>{PHASE_LABEL[w.phase]}</strong>: {pct(w.rate)} langkahmu salah (rata-rata {pct(w.baseline)}).</p>
        <div><Button asChild><Link to="/puzzle" search={{ mode: 'own', phase: w.phase }}>Latih kesalahan fase ini</Link></Button></div>
      </section>
    )
  }
  if (w.kind === 'mistake') {
    return (
      <section className={panel}>
        <p>
          <strong>{KIND_LABEL[w.mistake]}</strong>: {pct1(w.rate)} langkahmu salah di kategori ini ({w.count} kali; rata-rata kategori {pct1(w.baseline)}).
        </p>
        {w.trend && <p>{trendText(w.trend)}</p>}
        <div><Button asChild><Link to="/puzzle" search={{ mode: 'own', kind: w.mistake }}>Latih kategori ini</Link></Button></div>
      </section>
    )
  }
  const line = lines && w.exitPly ? findExitLine(lines, w.exitSan) : null
  return (
    <section className={panel}>
      <p>
        <strong>{w.family}</strong> sebagai {w.color === 'w' ? 'Putih' : 'Hitam'}: {w.games} game, skor {pct(w.score)}
        {w.exitPly ? `, keluar teori di ply ${w.exitPly}` : ''}.
      </p>
      {line && (
        <div>
          <Button asChild>
            <Link to="/coaching/opening" search={{ line: line.id, color: w.color, stop: w.exitPly ?? undefined }}>Latih sampai titik keluar</Link>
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
      ? { text: `Cadangan digabung: ${r.digests} catatan, ${r.cards} puzzle, ${r.games} game.`, error: false }
      : { text: r.error, error: true })
    if (r.ok) refresh()
  }

  if (!data) return <main className={page}><h1>Laporan</h1></main>
  const { report, skipped, saved } = data

  return (
    <main className={page}>
      <h1>Laporan</h1>
      <p>
        {report.games} game dihitung
        {report.accuracy !== null ? `, akurasi rata-rata ${Math.round(report.accuracy)}%` : ''}
        {report.trend !== null ? ` (${report.trend >= 0 ? '+' : ''}${report.trend.toFixed(1)} dibanding 10 game sebelumnya)` : ''}.
        {skipped > 0 ? ` ${skipped} dari ${saved} game tersimpan tidak dihitung: username tidak cocok atau game belum selesai.` : ''}
      </p>

      {report.need > 0 ? (
        <div className={panel}>
          <p><strong>Butuh {report.need} game lagi.</strong> Laporan baru bermakna setelah 5 game yang kamu mainkan direview.
            Isi username di import Lichess atau Chess.com supaya aplikasi tahu sisi mana milikmu.</p>
          <div><Button asChild><Link to="/review">Review game</Link></Button></div>
        </div>
      ) : report.weaknesses.length === 0 ? (
        <div className={panel}><p><strong>Belum ada kelemahan yang menonjol.</strong> Terus review game; laporan memperbarui diri.</p></div>
      ) : (
        report.weaknesses.map((w, i) => <Item key={i} w={w} lines={lines} />)
      )}

      {report.need === 0 && report.kindNeed > 0 && (
        <p>Analisis kategori kesalahan butuh {report.kindNeed} game lagi yang direview.</p>
      )}

      {report.improved.length > 0 && (
        <section className={panel}>
          <p><strong>Membaik</strong></p>
          <ul>
            {report.improved.map((s) => (
              <li key={s.kind}>{KIND_LABEL[s.kind]}: {s.trend && trendText(s.trend)}</li>
            ))}
          </ul>
        </section>
      )}

      {report.kinds.length > 0 && (
        <details className={panel}>
          <summary>Rincian kategori</summary>
          <ul>
            {report.kinds.map((s) => (
              <li key={s.kind}>{KIND_LABEL[s.kind]}: {s.count} kesalahan ({pct1(s.rate)} dari langkahmu)</li>
            ))}
          </ul>
        </details>
      )}

      <div className={panel}>
        <p><strong>Cadangan</strong>: data disimpan di browser ini. Unduh cadangan sebelum membersihkan browser, atau untuk pindah perangkat.</p>
        <div className={row}>
          <Button variant="outline" onClick={download}>Ekspor JSON</Button>
          <label className={row}>
            <span>Impor JSON</span>
            <input className={field} type="file" accept="application/json,.json" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>
        {note && <p role={note.error ? 'alert' : 'status'} className={note.error ? errorBox : undefined}>{note.text}</p>}
      </div>
    </main>
  )
}
