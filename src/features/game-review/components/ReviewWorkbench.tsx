import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import type { PositionEval } from '@/shared/types/chess'
import { useNavigate } from '@tanstack/react-router'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { card, errorBox, field, fullPage, panel, progressBar, row } from '@/shared/lib/ui'
import { loadEco, type Eco } from '@/features/openings'
import { useGameReview } from '../hooks/useGameReview'
import { browserStorage, getGame, type SavedGame } from '../lib/history'
import { defaultDepth, clampDepth, CONFIG } from '../lib/config'
import { clockAt, fmtClock, parsePlayers, savedUsernames, type PlayerInfo } from '../lib/players'
import { playMove, rateVariation, terminalEval, uciToSan, type VarMove } from '../lib/variation'
import { explainMove } from '../lib/explain'
import { formatEval, labelBadgeSvg } from '../lib/labelMeta'
import { PENDING_PGN_KEY } from '../lib/sample'
import { EvalBar } from './EvalBar'
import { EvalGraph } from './EvalGraph'
import { LabelBadge } from './LabelBadge'
import { GameImport } from './GameImport'
import { MoveList } from './MoveList'
import { Summary } from './Summary'
import { displayName, tr } from '@/shared/i18n'
import { KnightLoader } from '@/shared/components/KnightLoader'

export function ReviewWorkbench({ gameId, onSaved }: { gameId?: string; onSaved?: (game: SavedGame) => void }) {
  const [pgn, setPgn] = useState('')
  const [depth, setDepth] = useState<number>(CONFIG.depth.desktop)
  const [ply, setPly] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showBest, setShowBest] = useState(false)
  // Variasi buatan pengguna: cabang dari game asli di ply `base`; fens[0] = posisi di `base`.
  const [variation, setVariation] = useState<{ base: number; fens: string[]; moves: VarMove[] } | null>(null)
  const [vply, setVply] = useState(0)
  const [varEvals, setVarEvals] = useState<Record<string, PositionEval>>({})
  const [varError, setVarError] = useState(false)
  const [resetKey, setResetKey] = useState(0)
  const [eco, setEco] = useState<Eco | null>(null)
  const [missing, setMissing] = useState(false)
  const navigate = useNavigate()
  const { state, start, cancel, show, analyze } = useGameReview(onSaved)
  const result = state.status === 'done' ? state.result : null
  const running = state.status === 'running'

  // Depth bawaan bergantung perangkat; dibaca setelah mount agar HTML awal sama di semua perangkat.
  useEffect(() => setDepth(defaultDepth(window.matchMedia('(pointer: coarse)').matches)), [])
  useEffect(() => { setPly(0); setVariation(null); setVply(0); setVarEvals({}) }, [result])

  // Data bukaan untuk label Book di variasi; gagal dimuat berarti tanpa label Book.
  useEffect(() => { loadEco().then(setEco, () => {}) }, [])

  // PGN dari halaman lain (mis. ringkasan Latihan): diisi sekali ke kolom, tidak dianalisis otomatis.
  useEffect(() => {
    try {
      const p = sessionStorage.getItem(PENDING_PGN_KEY)
      if (p) { sessionStorage.removeItem(PENDING_PGN_KEY); setPgn(p) }
    } catch { /* abaikan */ }
  }, [])

  // Membuka game tersimpan (?game=<id>) tanpa menjalankan engine.
  useEffect(() => {
    if (!gameId) {
      setMissing(false)
      return
    }
    const store = browserStorage()
    const saved = store ? getGame(store, gameId) : undefined
    if (!saved) {
      setMissing(true)
      return
    }
    setMissing(false)
    setPgn(saved.pgn)
    setDepth(saved.depth)
    show(saved.result)
  }, [gameId, show])

  const players = useMemo(() => parsePlayers(pgn, savedUsernames()), [pgn])
  // Papan menghadap ke sisi akun yang diimpor; tanpa kecocokan tetap dari sisi Putih.
  useEffect(() => setFlipped(players.mine === 'black'), [result]) // eslint-disable-line react-hooks/exhaustive-deps

  const last = result?.moves.length ?? 0
  const exitVariation = () => { setVariation(null); setVply(0) }
  const nav = {
    start: () => { exitVariation(); setPly(0) },
    back: () => (variation ? (vply > 0 ? setVply(vply - 1) : (setPly(Math.max(0, variation.base - 1)), exitVariation())) : setPly((p) => Math.max(0, p - 1))),
    next: () => (variation ? setVply((v) => Math.min(variation.moves.length, v + 1)) : setPly((p) => Math.min(last, p + 1))),
    end: () => (variation ? setVply(variation.moves.length) : setPly(last)),
  }
  const navRef = useRef(nav)
  navRef.current = nav

  useEffect(() => {
    if (!result) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return
      const n = navRef.current
      if (e.key === 'ArrowLeft') n.back()
      else if (e.key === 'ArrowRight') n.next()
      else if (e.key === 'Home') n.start()
      else if (e.key === 'End') n.end()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [result])

  // Posisi yang sedang tampil: game asli, atau variasi buatan pengguna.
  const mainMove = result && ply > 0 ? result.moves[ply - 1] : null
  const fen = result ? (variation ? variation.fens[vply] : result.fens[ply]) : ''
  const curEval: PositionEval | undefined = !result ? undefined : variation ? (vply === 0 ? result.evals[variation.base] : varEvals[fen]) : result.evals[ply]
  const lastMove = variation ? (vply > 0 ? variation.moves[vply - 1] : result && variation.base > 0 ? result.moves[variation.base - 1] : null) : mainMove
  const san = lastMove?.san
  const bestUci = curEval?.lines[0].pv[0]
  // Penilaian langkah-langkah variasi (dipakai kartu, papan, dan daftar langkah).
  const varRatings = useMemo(
    () => (result && variation ? rateVariation(variation, result, varEvals, eco?.isBookPosition ?? (() => false)) : []),
    [result, variation, varEvals, eco],
  )
  const varRating = vply > 0 ? varRatings[vply - 1] : null
  const label = variation ? varRating?.label : mainMove?.label
  useEffect(() => setShowBest(false), [fen])

  // Analisis posisi variasi yang belum punya evaluasi.
  useEffect(() => {
    if (!variation || vply === 0 || varEvals[fen]) return
    const done = terminalEval(fen)
    if (done) { setVarEvals((m) => ({ ...m, [fen]: done })); return }
    let stale = false
    setVarError(false)
    analyze(fen, clampDepth(depth)).then(
      (r) => setVarEvals((m) => ({ ...m, [fen]: r })),
      (e) => { if (!stale && (e as Error).name !== 'AbortError') setVarError(true) },
    )
    return () => { stale = true }
  }, [variation, vply, fen]) // eslint-disable-line react-hooks/exhaustive-deps

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (!fen) return map
    for (const m of new Chess(fen).moves({ verbose: true })) map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    return map
  }, [fen])

  function onBoardMove(raw: string) {
    if (!result) return
    const m = playMove(fen, raw)
    if (!m) return setResetKey((k) => k + 1)
    if (!variation) {
      // Langkah yang sama dengan game asli: cukup maju, bukan variasi baru.
      if (result.moves[ply]?.uci === m.uci) return setPly(ply + 1)
      setVariation({ base: ply, fens: [fen, m.fen], moves: [{ uci: m.uci, san: m.san }] })
      return setVply(1)
    }
    if (variation.moves[vply]?.uci === m.uci) return setVply(vply + 1)
    setVariation({ base: variation.base, fens: [...variation.fens.slice(0, vply + 1), m.fen], moves: [...variation.moves.slice(0, vply), { uci: m.uci, san: m.san }] })
    setVply(vply + 1)
  }

  return (
    <main className={fullPage}>
      <h1 className={result ? 'sr-only' : undefined}>{tr('Review game')}</h1>
      {missing && <p role="alert" className={errorBox}>{tr('Game tersimpan tidak ditemukan. Tempel PGN untuk menganalisis.')}</p>}

      <div className={cn('grid gap-5', result && 'order-last')}>
      <GameImport onPick={setPgn} disabled={running} />

      <section className={panel} aria-label={tr('Masukkan game')}>
        <label htmlFor="pgn">PGN</label>
        <textarea id="pgn" className={field} rows={6} maxLength={50_000} value={pgn} onChange={(e) => setPgn(e.target.value)} placeholder={tr('Tempel PGN di sini')} />
        <div className={row}>
          <label htmlFor="depth">{tr('Depth')}</label>
          <input id="depth" className={cn(field, 'w-16 desk:w-24')} type="number" min={CONFIG.depth.min} max={CONFIG.depth.max} value={depth} onChange={(e) => setDepth(Number(e.target.value))} onBlur={() => setDepth(clampDepth(depth))} />
          {/* Satu kelompok, supaya Batal tidak turun sendirian di layar sempit. */}
          <div className="flex gap-3">
            <Button onClick={() => { const d = clampDepth(depth); setDepth(d); navigate({ to: '/review', search: {}, replace: true }); start(pgn, d) }} disabled={running || !pgn.trim()}>{tr('Analisis')}</Button>
            {running && <Button variant="outline" onClick={cancel}>{tr('Batal')}</Button>}
          </div>
        </div>
        {state.status === 'running' && (
          <p className="flex items-center gap-2">
            <KnightLoader />
            <progress className={progressBar} max={state.total || 1} value={state.done} /> <span className="font-mono">{state.done}/{state.total}</span>
          </p>
        )}
        {state.status === 'error' && <p role="alert" className={errorBox}>{state.message}</p>}
      </section>
      </div>

      {result && (
        <>
        {/* Desktop/tablet: papan sebesar tinggi layar di kiri; kolom kanan terkunci setinggi layar (pelatih, kontrol, daftar langkah yang menggulir sendiri, grafik).
            Ponsel: pelatih di atas, papan penuh lebar, bilah kontrol menempel di atas dock. */}
        <section className="grid gap-3 desk:h-[calc(100dvh-2rem)] desk:grid-cols-[minmax(0,1fr)_clamp(300px,26vw,380px)] desk:grid-rows-[auto_auto_minmax(0,1fr)] desk:gap-x-5 desk:gap-y-3" aria-label={tr('Hasil analisis')}>
          <div className={`${card} order-1 flex flex-col gap-1 p-3 max-desk:h-36 desk:col-start-2 desk:row-start-1`} aria-live="polite">
            <p className="flex flex-none items-center gap-2 font-bold">
              {san ? (<><span className="font-mono">{san}</span> {label && <LabelBadge label={label} />} </>) : `${tr('Posisi awal')} `}
              <span className="font-mono">{curEval ? formatEval(curEval.lines[0].eval) : varError ? tr('engine gagal') : '…'}</span>
              {variation ? <Button variant="outline" className="ml-auto h-6 min-h-0 px-2 text-[.65rem] [--lip:2px] [--radius-ui:8px]" onClick={() => { setPly(variation.base); exitVariation() }}>{tr('Kembali ke game')}</Button> : players.timeControl && <span className="ml-auto font-mono text-sm opacity-70">{players.timeControl}</span>}
            </p>
            {!variation && mainMove && result && (
              <p className="min-h-0 overflow-y-auto text-[.95rem] leading-snug font-semibold">{explainMove(mainMove, result.fens[ply - 1], result.evals[ply - 1], result.evals[ply])}</p>
            )}
            {variation && (
              <p className="min-h-0 overflow-y-auto text-[.95rem] leading-snug font-semibold">
                {varRating ? varRating.text : vply === 0 ? tr('Coba langkah lain di papan.') : <span className="flex items-center gap-2"><KnightLoader />{tr('Menilai langkahmu…')}</span>}
              </p>
            )}
          </div>

          {/* Papan: ponsel penuh lebar layar; desktop sebesar tinggi layar yang tersedia. */}
          <div className="order-2 -mx-4 grid min-w-0 content-start gap-1.5 desk:col-start-1 desk:row-span-3 desk:row-start-1 desk:mx-0 desk:w-[min(100%,calc(100dvh-5.75rem))] desk:justify-self-center">
            <PlayerLine p={players} side={flipped ? 'white' : 'black'} ply={variation ? variation.base : ply} />
            <div className="flex items-stretch gap-1 desk:gap-2 [&_.board-frame]:w-auto [&_.board-frame]:min-w-0 [&_.board-frame]:flex-1 max-desk:[&_.board-frame]:rounded-none max-desk:[&_.board-frame]:[--corner:0px] max-desk:[&_.board-frame]:border-x-0 max-desk:[&_.board-frame]:shadow-none">
              <EvalBar value={curEval?.lines[0].eval} flipped={flipped} />
              <Board
                fen={fen}
                lastMove={lastMove?.uci}
                check={!!san && /[+#]/.test(san)}
                bestMove={showBest ? bestUci : undefined}
                orientation={flipped ? 'black' : 'white'}
                mine={players.mine ?? 'white'}
                interactive={{ dests, onMove: onBoardMove }}
                resetKey={resetKey}
                mark={lastMove && label ? { square: lastMove.uci.slice(2, 4), ok: true, svg: labelBadgeSvg(label) } : undefined}
              />
            </div>
            <PlayerLine p={players} side={flipped ? 'black' : 'white'} ply={variation ? variation.base : ply} />
          </div>

          <div className="sticky bottom-[calc(4.65rem+env(safe-area-inset-bottom))] z-40 order-3 -mx-4 grid grid-cols-5 gap-2 bg-paper p-2 desk:static desk:bg-transparent desk:col-start-2 desk:row-start-2 desk:mx-0 desk:p-0">
            <Button variant="outline" className="h-12 text-xl" aria-label={tr('Ke awal')} onClick={nav.start}>⏮</Button>
            <Button variant="outline" className="h-12 text-xl" aria-label={tr('Mundur')} onClick={nav.back}>◀</Button>
            <Button variant="outline" className="h-12 text-xl" aria-label={tr('Maju')} onClick={nav.next}>▶</Button>
            <Button variant="outline" className="h-12 text-xl" aria-label={tr('Ke akhir')} onClick={nav.end}>⏭</Button>
            <Button variant="outline" className="h-12 text-xl" aria-label={tr('Putar papan')} onClick={() => setFlipped((f) => !f)}>⇅</Button>
            <Button variant="outline" className="col-span-5 h-12 text-base" onClick={() => setShowBest((v) => !v)} disabled={!bestUci} aria-pressed={showBest}>
              {showBest && bestUci ? <><span className="font-mono">{uciToSan(fen, bestUci)}</span>&nbsp;{tr('(sembunyikan)')}</> : tr('Langkah terbaik')}
            </Button>
          </div>

          <div className="order-4 grid min-h-0 content-start gap-3 desk:col-start-2 desk:row-start-3 desk:grid-rows-[minmax(0,1fr)_auto]">
            <MoveList variation={variation ? { base: variation.base, moves: variation.moves.map((m, i) => ({ ...m, label: varRatings[i]?.label })), vply, onSelect: setVply } : undefined} className="max-desk:max-h-72 desk:max-h-none desk:min-h-0" moves={result.moves} ply={variation ? variation.base : ply} onSelect={(p) => { exitVariation(); setPly(p) }} />
            <EvalGraph evals={result.evals} ply={ply} onSelect={(p) => { exitVariation(); setPly(p) }} />
          </div>
        </section>
        <Summary white={players.white} black={players.black} moves={result.moves} accuracy={result.accuracy} opening={result.opening} leftTheoryPly={result.leftTheoryPly} onSelect={(p) => { exitVariation(); setPly(p) }} />
        </>
      )}
    </main>
  )
}

function PlayerLine({ p, side, ply }: { p: PlayerInfo; side: 'white' | 'black'; ply: number }) {
  const w = side === 'white'
  const elo = w ? p.whiteElo : p.blackElo
  const c = clockAt(p, ply, side)
  return (
    <p className="flex h-7 items-center gap-x-2 font-bold whitespace-nowrap max-desk:px-4">
      <span className="min-w-0 truncate"><span className={`mr-2 inline-block size-3 rounded-full border-2 border-ink ${w ? 'bg-white' : 'bg-ink'}`} role="img" aria-label={w ? tr('Putih') : tr('Hitam')} /><strong>{displayName(w ? p.white : p.black)}</strong>{elo && <span className="font-mono"> ({elo})</span>}{p.mine === side && <span> · {tr('Kamu')}</span>}</span>
      {c && <span className="ml-auto flex-none font-mono tabular-nums">⏱ {fmtClock(c.left)}{c.used !== null && <span className="inline-block w-[6ch] text-right text-sm opacity-70">−{c.used.toFixed(1)}s</span>}</span>}
    </p>
  )
}
