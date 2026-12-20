import { useEffect, useMemo, useRef, useState } from 'react'
import { fullPage, boardCol, fullGrid, stack } from '@/shared/lib/ui'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import type { Eco } from '@/features/openings'
import { Board } from '@/shared/components/board/Board'
import { createBrowserEngine } from '@/shared/engine/browser'
import type { Engine } from '@/shared/engine/engine'
import { whenVisible } from '@/shared/lib/visibility'
import type { Color } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { evaluateDeviation, type Deviation } from '../lib/evaluate'
import { extensions, lineToUci, userSteps, type EcoLine } from '../lib/lines'
import { gameStatus, queenPromo, type Level } from '../lib/play'
import {
  askHint, expectedMove, fenAt, isFinished, isUserTurn, judge, playCorrect, playOpponent, playWrong, reveal,
  startTrainer,
} from '../lib/trainer'
import { CoachPanel } from './CoachPanel'
import { PlaySession, type EngineHandle } from './PlaySession'
import { TrainingSummary } from './TrainingSummary'
import { tr } from '@/shared/i18n'

const OPPONENT_DELAY_MS = 600
const epdOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

type Props = { line: EcoLine; color: Color; eco: Eco; stopAt?: number; lines: EcoLine[] }

export function TrainingSession({ line, color, eco, stopAt, lines }: Props) {
  // stopAt memotong jalur: latihan berhenti tepat setelah langkah buku di titik keluar teori.
  const uciLine = useMemo(() => lineToUci(line.pgn).slice(0, stopAt), [line, stopAt])
  const total = userSteps(uciLine.length, color)
  const startMessage = coachMessage({ kind: 'start', name: line.name, steps: total })

  const [t, setT] = useState(() => startTrainer(uciLine, color))
  const [message, setMessage] = useState(startMessage)
  const [judging, setJudging] = useState(false)
  const [showAll, setShowAll] = useState(false) // "Tampilkan langkah": memainkan sisa jalur satu per satu
  const [rev, setRev] = useState(0)
  const token = useRef(0)
  const engineRef = useRef<Engine | null>(null)
  const [play, setPlay] = useState<Level | null>(null)
  const pendingEngine = useRef<Promise<Engine> | null>(null)
  const handle = useMemo<EngineHandle>(
    () => ({
      get() {
        if (engineRef.current) return Promise.resolve(engineRef.current)
        // Panggilan bersamaan (analisis A dan B) berbagi satu pembuatan engine.
        pendingEngine.current ??= createBrowserEngine()
          .then((e) => (engineRef.current = e))
          .finally(() => { pendingEngine.current = null })
        return pendingEngine.current
      },
      stop: () => engineRef.current?.stop(),
      reset() {
        engineRef.current?.dispose()
        engineRef.current = null
      },
    }),
    [],
  )

  const fen = useMemo(() => fenAt(t), [t])
  const finished = isFinished(t)
  const canContinue = useMemo(() => finished && !gameStatus(t.line, color), [finished, t.line, color])
  const opponentTurn = !finished && !isUserTurn(t)
  const canAct = isUserTurn(t) && !judging && !showAll

  // Langkah otomatis lawan.
  useEffect(() => {
    if (!opponentTurn) return
    const id = setTimeout(() => setT((s) => playOpponent(s)), OPPONENT_DELAY_MS)
    return () => clearTimeout(id)
  }, [opponentTurn, t.ply])

  // Sisa langkah pengguna dimainkan otomatis (dihitung salah); langkah lawan ditangani efek di atas.
  useEffect(() => {
    if (!showAll || !isUserTurn(t)) return
    const id = setTimeout(() => setT((s) => reveal(s)), OPPONENT_DELAY_MS)
    return () => clearTimeout(id)
  }, [showAll, t])

  // Engine dan evaluasi yang tertunda dibersihkan saat halaman ditinggalkan.
  useEffect(
    () => () => {
      token.current++
      engineRef.current?.dispose()
      engineRef.current = null
    },
    [],
  )

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (!canAct) return map // papan dikunci saat lawan melangkah atau coach menilai
    for (const m of new Chess(fen).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [fen, canAct])

  const opening = useMemo(() => eco.identify(t.line.slice(0, t.ply)).opening, [eco, t.line, t.ply])
  const expected = expectedMove(t)

  async function onBoardMove(raw: string) {
    if (!canAct) return
    const game = new Chess(fen)
    const from = raw.slice(0, 2)
    const to = raw.slice(2, 4)
    const uci = queenPromo(fen, raw)
    const san = game.move({ from, to, promotion: uci[4] }).san // legal: berasal dari `dests`
    const verdict = judge(t, uci, eco)

    if (verdict === 'benar') {
      setT(playCorrect(t))
      setMessage(coachMessage({ kind: 'correct', san }))
      return
    }
    setT(playWrong(t))
    setRev((r) => r + 1) // papan memulihkan posisi: langkah yang diseret ditolak
    if (verdict === 'teori-lain') {
      setMessage(coachMessage({ kind: 'alternate', san, opening: eco.openingAt(epdOf(game.fen()))?.name ?? null }))
      return
    }

    // Di luar teori: Stockfish menilai. Engine baru dibuat di sini (malas).
    const mine = ++token.current
    setJudging(true)
    setMessage(coachMessage({ kind: 'judging' }))
    let deviation: Deviation | null = null
    try {
      await whenVisible()
      deviation = await evaluateDeviation(await handle.get(), fen, uci)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // "Mulai ulang" sudah membersihkan keadaan
      deviation = null // engine gagal dimuat: turun ke pesan tanpa penilaian
    }
    if (token.current !== mine) return
    setJudging(false)
    setMessage(coachMessage({ kind: 'offTheory', san, deviation }))
  }

  function onHint() {
    if (!canAct) return
    const next = askHint(t)
    setT(next)
    setMessage(coachMessage({ kind: 'hint', level: next.hintLevel as 1 | 2 }))
  }

  function onReveal() {
    if (!canAct || !expected) return
    setMessage(tr('Menampilkan seluruh jalur…'))
    setShowAll(true)
  }

  function onRestart() {
    token.current++ // evaluasi yang tertunda menjadi usang
    engineRef.current?.stop()
    setJudging(false)
    setShowAll(false)
    setPlay(null)
    setT(startTrainer(uciLine, color))
    setMessage(startMessage)
    setRev((r) => r + 1)
  }

  if (play) {
    return (
      <PlaySession
        name={line.name}
        startMoves={t.line}
        color={color}
        level={play}
        eco={eco}
        handle={handle}
        onBack={() => setPlay(null)}
        onAgain={onRestart}
      />
    )
  }

  return (
    <main className={fullPage}>
      <h1 className="sr-only">{line.name}</h1>
      <section className={fullGrid} aria-label={tr('Sesi latihan')}>
        <div className={boardCol}>
          <Board
            fen={fen}
            orientation={color === 'w' ? 'white' : 'black'}
            lastMove={t.ply > 0 ? t.line[t.ply - 1] : undefined}
            check={new Chess(fen).inCheck()}
            interactive={{ dests, onMove: onBoardMove }}
            highlight={t.hintLevel === 1 && expected ? expected.slice(0, 2) : undefined}
            bestMove={t.hintLevel === 2 && expected ? expected : undefined}
            resetKey={rev}
          />
        </div>
        <div className={stack}>
          {finished ? (
            <TrainingSummary state={t} opening={opening} canContinue={canContinue} longer={extensions(lines, line, uciLine.length)} color={color} onPlay={setPlay} onRestart={onRestart} />
          ) : (
            <CoachPanel
              opening={opening}
              step={Math.min(t.results.length + 1, total)}
              total={total}
              message={message}
              judging={judging}
              canAct={canAct}
              onHint={onHint}
              onReveal={onReveal}
              onRestart={onRestart}
            />
          )}
        </div>
      </section>
    </main>
  )
}
