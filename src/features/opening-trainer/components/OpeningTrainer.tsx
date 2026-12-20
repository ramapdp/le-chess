import { useEffect, useState } from 'react'
import { errorBox, page } from '@/shared/lib/ui'
import { Link } from '@tanstack/react-router'
import { loadEco, type Eco } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Color } from '@/shared/types/chess'
import { loadEcoLines, resolveColor, type EcoLine } from '../lib/lines'
import { LinePicker } from './LinePicker'
import { TrainingSession } from './TrainingSession'
import { PageLoader } from '@/shared/components/KnightLoader'
import { tr } from '@/shared/i18n'

type Props = { lineId?: number; color?: Color; stop?: number }

export function OpeningTrainer({ lineId, color, stop }: Props) {
  const [data, setData] = useState<{ lines: EcoLine[]; eco: Eco } | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    setFailed(false)
    Promise.all([loadEcoLines(), loadEco()]).then(
      ([lines, eco]) => live && setData({ lines, eco }),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [attempt])

  if (failed) {
    return (
      <main className={page}>
        <h1>{tr('Latihan bukaan')}</h1>
        <p role="alert" className={errorBox}>{tr('Data bukaan gagal dimuat.')}</p>
        <div><Button onClick={() => setAttempt((a) => a + 1)}>{tr('Coba lagi')}</Button></div>
      </main>
    )
  }
  if (!data) {
    return (
      <main className={page}>
        <h1>{tr('Latihan bukaan')}</h1>
        <PageLoader label={tr('Memuat data bukaan…')} />
      </main>
    )
  }
  if (lineId === undefined) return <LinePicker lines={data.lines} />

  const line = data.lines[lineId]
  if (!line) {
    return (
      <main className={page}>
        <h1>{tr('Latihan bukaan')}</h1>
        <p role="alert" className={errorBox}>{tr('Bukaan tidak ditemukan.')}</p>
        <div><Button asChild><Link to="/coaching/opening">{tr('Pilih bukaan')}</Link></Button></div>
      </main>
    )
  }
  // Jalur dipotong di titik keluar teori; sisi dipilih menurut panjang yang dilatih.
  const plies = Math.min(stop ?? line.plies, line.plies)
  const chosen = resolveColor(plies, color)
  return <TrainingSession key={`${line.id}-${chosen}-${plies}`} line={line} color={chosen} eco={data.eco} stopAt={stop} lines={data.lines} />
}
