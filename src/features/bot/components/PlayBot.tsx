import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Rocket, Timer, Zap } from 'lucide-react'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { PENDING_PGN_KEY } from '@/features/game-review'
import { coachMessage, fenOf, gameStatus, pgnOf, queenPromo, sanOf, type GameEnd } from '@/features/opening-trainer'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { tr } from '@/shared/i18n'
import { cn } from '@/shared/lib/utils'
import { createBrowserEngine } from '@/shared/engine/browser'
import type { BotEngine } from '@/shared/engine/engine'
import { boardCol, coachActions, coachPanel, coachText, errorBox, fullGrid, fullPage, page, panel, stack } from '@/shared/lib/ui'
import type { Color } from '@/shared/types/chess'
import { botMove, ELO } from '../lib/bot'
import { formatClock, TIME_GROUPS, timeLabel, timeoutEnd, type TimeControl } from '../lib/clock'

const COLORS = { w: 'Putih', b: 'Hitam', random: 'Acak' } as const
type Choice = keyof typeof COLORS
const GROUP_ICONS = { Bullet: Rocket, Blitz: Zap, Rapid: Timer }
const SURRENDER: GameEnd = { result: 'kalah', reason: 'menyerah' }
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function PlayBot() {
  const [elo, setElo] = useState(ELO.start)
  const [choice, setChoice] = useState<Choice>('w')
  const [time, setTime] = useState<TimeControl | null>(null)
  const [game, setGame] = useState<{ color: Color; round: number } | null>(null)

  const start = () =>
    setGame((g) => ({ color: choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : choice, round: (g?.round ?? 0) + 1 }))

  if (game) return <Game key={game.round} elo={elo} time={time} color={game.color} onAgain={start} onBack={() => setGame(null)} />

  return (
    <main className={page}>
      <h1>{tr('Main lawan bot')}</h1>
      <p className="font-bold">{tr('Pilih kekuatan lawan, warnamu, dan waktu.')}</p>
      <div className={`${panel} max-w-[560px]`}>
        <label className="grid gap-1">
          <span>{tr('ELO lawan')}: <strong className="text-2xl font-black">{elo}</strong></span>
          <input type="range" className="min-h-11 w-full accent-accent" min={ELO.min} max={ELO.max} step={ELO.step} value={elo} onChange={(e) => setElo(Number(e.target.value))} />
        </label>
        <p className="text-sm font-bold opacity-70">{tr('Di bawah 1320 angka ELO hanya perkiraan.')}</p>
        <fieldset className="m-0 flex flex-wrap gap-x-4 rounded-sm border-2 border-line px-3 py-1">
          <legend className="px-1 font-bold">{tr('Warna')}</legend>
          {(Object.keys(COLORS) as Choice[]).map((c) => (
            <label key={c} className="inline-flex min-h-11 cursor-pointer items-center gap-[.4rem]">
              <input type="radio" name="color" value={c} checked={choice === c} onChange={() => setChoice(c)} />
              {tr(COLORS[c])}
            </label>
          ))}
        </fieldset>
        <fieldset className="m-0 grid min-w-0 gap-3 rounded-sm border-2 border-line px-3 pt-1 pb-4">
          <legend className="px-1 font-bold">{tr('Waktu')}</legend>
          <Button variant={time ? 'outline' : 'selected'} aria-pressed={!time} onClick={() => setTime(null)}>{tr('Tanpa waktu')}</Button>
          {TIME_GROUPS.map(({ name, controls }) => {
            const Icon = GROUP_ICONS[name]
            return (
              <div key={name} role="group" aria-label={name} className="grid grid-cols-3 gap-2">
                <p className="col-span-3 flex items-center gap-[.4rem] font-extrabold"><Icon size={18} strokeWidth={2.5} aria-hidden="true" />{name}</p>
                {controls.map((c) => (
                  <Button key={timeLabel(c)} className="px-2 normal-case" variant={time === c ? 'selected' : 'outline'} aria-pressed={time === c} onClick={() => setTime(c)}>
                    {timeLabel(c)}
                  </Button>
                ))}
              </div>
            )
          })}
          {time && <p className="text-sm font-bold opacity-70">{tr('Jam berjalan setelah kedua pihak melangkah.')}</p>}
        </fieldset>
        <Button onClick={start}>{tr('Mulai')}</Button>
      </div>
    </main>
  )
}

function Game({ elo, time, color, onAgain, onBack }: { elo: number; time: TimeControl | null; color: Color; onAgain: () => void; onBack: () => void }) {
  const navigate = useNavigate()
  const [moves, setMoves] = useState<string[]>([])
  const [surrendered, setSurrendered] = useState(false)
  const [failed, setFailed] = useState(false)
  const engine = useRef<Promise<BotEngine> | null>(null)

  const drop = () => {
    engine.current?.then((e) => e.dispose(), () => {})
    engine.current = null
  }
  useEffect(() => drop, [])

  const fen = useMemo(() => fenOf(moves), [moves])
  const turn = fen.split(' ')[1] as Color
  const userTurn = turn === color
  const [clock, setClock] = useState(() => ({ w: (time?.min ?? 0) * 60_000, b: (time?.min ?? 0) * 60_000 }))
  const flagged: Color | null = !time ? null : clock.w <= 0 ? 'w' : clock.b <= 0 ? 'b' : null
  const end = useMemo(
    () => (surrendered ? SURRENDER : gameStatus(moves, color) ?? (flagged ? timeoutEnd(fen, flagged, color) : null)),
    [surrendered, moves, color, fen, flagged],
  )
  // Seperti Lichess: jam baru jalan setelah dua langkah pertama, jadi waktu muat engine tidak memotong jam bot.
  const ticking = !!time && moves.length >= 2 && !end && !failed

  useEffect(() => {
    if (!ticking) return
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      const spent = now - last
      last = now
      setClock((c) => ({ ...c, [turn]: Math.max(0, c[turn] - spent) }))
    }
    const id = setInterval(tick, 100)
    return () => { clearInterval(id); tick() }
  }, [ticking, turn])

  const push = (uci: string) => {
    setMoves((m) => [...m, uci])
    if (ticking) setClock((c) => ({ ...c, [turn]: c[turn] + time!.inc * 1000 }))
  }
  const sans = useMemo(() => moves.map((u, i) => sanOf(fenOf(moves.slice(0, i)), u)), [moves])

  useEffect(() => {
    if (end || failed || userTurn) return
    let live = true
    const fromEngine = () => (engine.current ??= createBrowserEngine()).then((e) => e.play(fen, elo))
    // Jeda pura-pura berpikir dipersingkat saat pakai jam, karena ikut memotong waktu bot.
    Promise.all([botMove(fen, elo, fromEngine), delay(time ? 100 : 400)]).then(
      ([reply]) => { if (live) push(reply) },
      () => { if (live) setFailed(true) },
    )
    return () => { live = false }
  }, [fen, userTurn, end, failed, elo])

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (!userTurn || end) return map
    for (const m of new Chess(fen).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [fen, userTurn, end])

  function openReview() {
    try { sessionStorage.setItem(PENDING_PGN_KEY, pgnOf(moves, end, color)) } catch { /* penyimpanan ditolak */ }
    navigate({ to: '/review' })
  }

  const title = tr('Bot {elo}', { elo })
  const clockRow = (side: Color, name: string) => time && (
    <div className="flex items-center justify-between gap-3 py-1 font-extrabold">
      <span>{name}</span>
      <span role="timer" aria-label={name} className={cn('rounded-sm border-2 border-line px-3 font-mono text-2xl tabular-nums', turn === side && !end ? 'bg-soft text-soft-ink' : 'bg-white', clock[side] < 10_000 && 'bg-danger')}>
        {formatClock(clock[side])}
      </span>
    </div>
  )
  return (
    <main className={fullPage}>
      <h1 className="sr-only">{title}</h1>
      <section className={fullGrid} aria-label={tr('Sesi bermain')}>
        {/* 9rem = dua baris jam, supaya papan + jam muat tanpa menggulir. */}
        <div className={cn(boardCol, time && '[--board-off:9rem]')}>
          {clockRow(color === 'w' ? 'b' : 'w', title)}
          <Board
            fen={fen}
            orientation={color === 'w' ? 'white' : 'black'}
            lastMove={moves.at(-1)}
            check={new Chess(fen).inCheck()}
            interactive={{ dests, onMove: (raw) => { if (userTurn && !end) push(queenPromo(fen, raw)) } }}
          />
          {clockRow(color, tr('Kamu'))}
        </div>
        <div className={stack}>
          <div className={coachPanel}>
            <strong className="text-xl font-black">{title}</strong>
            {failed ? (
              <p role="alert" className={errorBox}>{coachMessage({ kind: 'engineDown' })}</p>
            ) : (
              <p className={coachText} aria-live="polite">
                {end ? coachMessage({ kind: 'ended', end }) : userTurn ? tr('Giliranmu') : tr('Lawan berpikir…')}
              </p>
            )}
            <ol className="flex max-h-60 flex-wrap content-start gap-x-3 gap-y-1 overflow-auto font-mono" aria-label={tr('Daftar langkah')}>
              {sans.map((san, i) => <li key={i}>{i % 2 === 0 && `${i / 2 + 1}. `}{san}</li>)}
            </ol>
            <div className={coachActions}>
              {end ? (
                <>
                  <Button onClick={openReview}>{tr('Buka di Review')}</Button>
                  <Button variant="outline" onClick={onAgain}>{tr('Main lagi')}</Button>
                  <Button variant="outline" onClick={onBack}>{tr('Ganti pengaturan')}</Button>
                </>
              ) : (
                <>
                  {failed && <Button onClick={() => { drop(); setFailed(false) }}>{tr('Coba lagi')}</Button>}
                  <Button variant="outline" onClick={() => setSurrendered(true)}>{tr('Menyerah')}</Button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
