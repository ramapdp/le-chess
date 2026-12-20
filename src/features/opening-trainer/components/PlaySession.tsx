import { useEffect, useMemo, useRef, useState } from 'react'
import { coachActions, coachPanel, errorBox, fullPage, boardCol, fullGrid, stack } from '@/shared/lib/ui'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { CONFIG, EvalBar } from '@/features/game-review'
import type { Eco } from '@/features/openings'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import type { Engine } from '@/shared/engine/engine'
import { whenVisible } from '@/shared/lib/visibility'
import type { Color, MoveEval, PositionEval } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { deviationFrom, type Deviation } from '../lib/evaluate'
import { fenOf, gameStatus, pickMove, queenPromo, type GameEnd, type Level } from '../lib/play'
import { sanOf } from '../lib/trainer'
import { PlayPanel } from './PlayPanel'
import { PlaySummary } from './PlaySummary'
import { tr } from '@/shared/i18n'

/** Engine milik TrainingSession yang dipinjamkan ke fase main. */
export type EngineHandle = { get: () => Promise<Engine>; stop: () => void; reset: () => void }

const OPPONENT_MIN_MS = 400
const DEPTH = CONFIG.depth.min
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const SURRENDER: GameEnd = { result: 'kalah', reason: 'menyerah' }

type Props = {
  name: string
  startMoves: string[]
  color: Color
  level: Level
  /** Tanpa `eco` (posisi awal bebas), nama bukaan tidak dikenali. */
  eco?: Eco
  /** Posisi awal selain posisi standar (latihan middle game dan endgame). */
  startFen?: string
  /** Sasaran latihan, tampil tetap di panel. */
  goal?: string
  /** Tujuan tombol keluar di ringkasan. */
  exit?: { to: '/coaching/opening' | '/coaching/middle' | '/coaching/endgame'; label: string }
  handle: EngineHandle
  onBack: () => void
  onAgain: () => void
}

export function PlaySession({ name, startMoves, color, level, eco, startFen, goal, exit, handle, onBack, onAgain }: Props) {
  const [moves, setMoves] = useState(startMoves)
  const [graded, setGraded] = useState<{ san: string; deviation: Deviation }[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [surrendered, setSurrendered] = useState(false)
  const [hint, setHint] = useState<{ level: 1 | 2; uci: string } | null>(null)
  const [rev, setRev] = useState(0)
  const [evalNow, setEvalNow] = useState<MoveEval>() // eval terbaru dari sudut Putih, untuk bar di kiri papan
  const token = useRef(0)
  /** Analisis A: posisi yang dihadapi pengguna, dianalisis di latar belakang. */
  const a = useRef<{ fen: string; p: Promise<PositionEval> } | null>(null)

  const fen = useMemo(() => fenOf(moves, startFen), [moves, startFen])
  const userTurn = fen.split(' ')[1] === color
  const end = useMemo(() => (surrendered ? SURRENDER : gameStatus(moves, color, startFen)), [surrendered, moves, color, startFen])
  const canAct = userTurn && !busy && !end && !failed
  const opening = useMemo(() => (eco && !startFen ? eco.identify(moves).opening : null), [eco, moves, startFen])

  function startA(fenNow: string): Promise<PositionEval> {
    const mine = token.current
    const p = whenVisible().then(() => handle.get()).then((e) => e.analyze({ fen: fenNow, depth: DEPTH, multiPv: 1 }))
    p.then((r) => { if (token.current === mine && a.current?.fen === fenNow) setEvalNow(r.lines[0].eval) }, () => {})
    p.catch((e: Error) => {
      if (e.name !== 'AbortError' && token.current === mine) setFailed(true)
    })
    a.current = { fen: fenNow, p }
    return p
  }
  const ensureA = (fenNow: string) => (a.current?.fen === fenNow ? a.current.p : startA(fenNow))

  async function analyzeB(fenNow: string): Promise<PositionEval> {
    await whenVisible()
    return (await handle.get()).analyze({ fen: fenNow, depth: DEPTH, multiPv: 2 })
  }

  /** Satu giliran penuh. `uci` null: lawan melangkah lebih dulu (jalur ECO berakhir di langkah pengguna). */
  async function turn(base: string[], uci: string | null) {
    const mine = ++token.current
    const stale = () => token.current !== mine
    const baseFen = fenOf(base, startFen)
    const now = uci ? [...base, uci] : base
    const nowFen = fenOf(now, startFen)
    setBusy(true)
    setHint(null)
    if (uci) setMoves(now)
    try {
      const before = uci ? await ensureA(baseFen) : null
      if (stale()) return
      const san = uci ? sanOf(baseFen, uci) : ''

      if (uci && gameStatus(now, color, startFen)) {
        // Langkah pengguna mengakhiri game: dinilai tanpa B, tidak ada balasan.
        setGraded((g) => [...g, { san, deviation: deviationFrom(before!, null, baseFen, uci) }])
        setBusy(false)
        return
      }

      const b = await analyzeB(nowFen)
      if (stale()) return
      setEvalNow(b.lines[0].eval)
      let verdict = ''
      if (uci) {
        const deviation = deviationFrom(before!, b, baseFen, uci)
        setGraded((g) => [...g, { san, deviation }])
        verdict = coachMessage({ kind: 'graded', san, deviation })
        setMessage(verdict)
      }
      const reply = pickMove(
        b.lines.map((l) => ({ uci: l.pv[0], eval: l.eval })),
        level,
        color === 'w' ? 'b' : 'w',
      )
      await delay(OPPONENT_MIN_MS) // label sempat terbaca sebelum lawan melangkah
      if (stale()) return
      setMoves([...now, reply])
      setMessage([verdict, coachMessage({ kind: 'opponent', san: sanOf(nowFen, reply) })].filter(Boolean).join(' '))
      setBusy(false)
    } catch (e) {
      if (stale() || (e as Error).name === 'AbortError') return
      // Engine gagal: kembalikan papan ke posisi sebelum langkah pengguna; langkah dimainkan ulang setelah "Coba lagi".
      setMoves(base)
      setBusy(false)
      setFailed(true)
      setRev((r) => r + 1)
      setMessage(coachMessage({ kind: 'engineDown' }))
    }
  }

  // Mulai analisis A begitu posisi giliran pengguna muncul (pengguna sedang berpikir).
  useEffect(() => {
    if (end || failed || busy || !userTurn) return
    if (a.current?.fen !== fen) startA(fen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, userTurn, end, failed, busy])

  // Jalur ECO berakhir di langkah pengguna: lawan melangkah lebih dulu.
  useEffect(() => {
    if (!end && !userTurn) void turn(startMoves, null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Analisis tertunda dihentikan saat halaman atau fase ditinggalkan.
  useEffect(
    () => () => {
      token.current++
      handle.stop()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (!canAct) return map // papan dikunci saat lawan berpikir atau game selesai
    for (const m of new Chess(fen).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [fen, canAct])

  function onBoardMove(raw: string) {
    if (!canAct) return
    void turn(moves, queenPromo(fen, raw))
  }

  async function onHint() {
    if (!canAct) return
    const mine = token.current
    try {
      const pos = await ensureA(fen) // menunggu A bila belum selesai
      if (token.current !== mine) return
      const best = pos.lines[0].pv[0]
      const next = hint && hint.uci === best ? 2 : 1
      setHint({ level: next, uci: best })
      setMessage(coachMessage({ kind: 'hint', level: next }))
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setFailed(true)
      setMessage(coachMessage({ kind: 'engineDown' }))
    }
  }

  function onUndo() {
    if (!canAct || graded.length === 0) return
    token.current++
    handle.stop()
    a.current = null // efek memulai A baru untuk posisi hasil pembatalan
    setMoves((m) => m.slice(0, -2))
    setGraded((g) => g.slice(0, -1))
    setHint(null)
    setRev((r) => r + 1)
    setMessage(coachMessage({ kind: 'undo' }))
  }

  function onSurrender() {
    token.current++
    handle.stop()
    setBusy(false)
    setSurrendered(true)
  }

  function onRetry() {
    token.current++
    handle.reset()
    a.current = null
    setBusy(false)
    setFailed(false)
    setMessage('')
    if (fen.split(' ')[1] !== color) void turn(moves, null) // lawan yang harus melangkah
  }

  return (
    <main className={fullPage}>
      <h1 className="sr-only">{name}</h1>
      <section className={fullGrid} aria-label={tr('Sesi bermain')}>
        <div className={boardCol}>
          <div className="flex flex-col gap-1.5 desk:flex-row desk:gap-2 [&_.board-frame]:min-w-0 desk:[&_.board-frame]:flex-1">
            <EvalBar value={evalNow} flipped={color === 'b'} />
            <Board
              fen={fen}
              orientation={color === 'w' ? 'white' : 'black'}
              lastMove={moves.length > 0 ? moves[moves.length - 1] : undefined}
              check={new Chess(fen).inCheck()}
              interactive={{ dests, onMove: onBoardMove }}
              highlight={hint ? hint.uci.slice(0, 2) : undefined}
              bestMove={hint?.level === 2 ? hint.uci : undefined}
              resetKey={rev}
            />
          </div>
        </div>
        <div className={stack}>
          {end ? (
            <PlaySummary
              end={end}
              moves={moves}
              userColor={color}
              labels={graded.map((g) => g.deviation.label)}
              opening={opening}
              startFen={startFen}
              exit={exit}
              onAgain={onAgain}
            />
          ) : failed ? (
            <div className={coachPanel}>
              <p role="alert" className={errorBox}>{coachMessage({ kind: 'engineDown' })}</p>
              <div className={coachActions}>
                <Button onClick={onRetry}>{tr('Coba lagi')}</Button>
                <Button variant="outline" onClick={onBack}>{tr('Kembali ke ringkasan latihan')}</Button>
              </div>
            </div>
          ) : (
            <PlayPanel
              opening={opening}
              goal={goal}
              message={message}
              last={graded.length > 0 ? { label: graded[graded.length - 1].deviation.label } : null}
              busy={busy}
              canHint={canAct}
              canUndo={canAct && graded.length > 0}
              onHint={onHint}
              onUndo={onUndo}
              onSurrender={onSurrender}
            />
          )}
        </div>
      </section>
    </main>
  )
}
