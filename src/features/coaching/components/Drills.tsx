import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { LEVEL_NAMES, LEVEL_ORDER, PlaySession, type Level } from '@/features/opening-trainer'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { boardCol, card, coachActions, coachPanel, coachText, fullGrid, fullPage, page, press, stack } from '@/shared/lib/ui'
import { cn } from '@/shared/lib/utils'
import { drillById, drillsOf, type Drill, type DrillKind } from '../lib/drills'
import { useEngineHandle } from './useEngineHandle'

const META = {
  middle: { to: '/coaching/middle', title: 'Middle game', back: 'Pilih posisi lain', intro: 'Pilih posisi, lalu mainkan melawan Stockfish. Coach menilai setiap langkahmu.' },
  end: { to: '/coaching/endgame', title: 'Endgame', back: 'Pilih endgame lain', intro: 'Latih posisi akhir klasik sampai hafal tekniknya. Lawanmu Stockfish, coach menilai tiap langkah.' },
} as const

export function Drills({ kind, drillId }: { kind: DrillKind; drillId?: string }) {
  const drill = drillById(drillId)
  return drill && drill.kind === kind ? <Runner key={drill.id} drill={drill} /> : <Picker kind={kind} />
}

function Picker({ kind }: { kind: DrillKind }) {
  const m = META[kind]
  return (
    <main className={page}>
      <h1>{m.title}</h1>
      <p className="font-bold">{m.intro}</p>
      <ul className="grid gap-4 min-[760px]:grid-cols-2">
        {drillsOf(kind).map((d) => (
          <li key={d.id}>
            <Link to={m.to} search={{ drill: d.id }} className={cn(card, press, 'grid h-full gap-1 p-4 text-ink shadow-lip-sm hover:bg-soft')}>
              <strong className="text-lg font-black">{d.title}</strong>
              <span className="font-bold">Sasaran: {d.goal}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}

function Runner({ drill }: { drill: Drill }) {
  const m = META[drill.kind]
  const handle = useEngineHandle()
  const [level, setLevel] = useState<Level>('sedang')
  const [round, setRound] = useState<number | null>(null) // null: belum mulai; angka: nomor putaran (untuk main ulang)
  const exit = { to: m.to, label: m.back }

  if (round !== null) {
    return (
      <PlaySession
        key={round}
        name={drill.title}
        startMoves={[]}
        startFen={drill.fen}
        goal={drill.goal}
        color={drill.color}
        level={level}
        handle={handle}
        exit={exit}
        onBack={() => setRound(null)}
        onAgain={() => setRound((r) => (r ?? 0) + 1)}
      />
    )
  }
  return (
    <main className={fullPage}>
      <h1 className="sr-only">{drill.title}</h1>
      <section className={fullGrid} aria-label={drill.title}>
        <div className={boardCol}>
          <Board fen={drill.fen} orientation={drill.color === 'w' ? 'white' : 'black'} />
        </div>
        <div className={stack}>
          <div className={coachPanel}>
            <strong className="text-xl font-black">{drill.title}</strong>
            <p className="font-extrabold">Sasaran: {drill.goal}</p>
            <p className={coachText}>{drill.tip}</p>
            <fieldset className="m-0 flex flex-wrap gap-x-4 rounded-sm border-2 border-line px-3 py-1 text-ink">
              <legend className="px-1 font-bold">Level lawan</legend>
              {LEVEL_ORDER.map((l) => (
                <label key={l} className="inline-flex min-h-11 cursor-pointer items-center gap-[.4rem] font-bold">
                  <input type="radio" name="level" value={l} checked={level === l} onChange={() => setLevel(l)} />
                  {LEVEL_NAMES[l]}
                </label>
              ))}
            </fieldset>
            <div className={coachActions}>
              <Button onClick={() => setRound(0)}>Mulai</Button>
              <Button variant="outline" asChild><Link to={m.to} search={{}}>{m.back}</Link></Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
