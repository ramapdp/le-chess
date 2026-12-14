import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Board } from '@/shared/components/board/Board'
import { playMoveSound } from '@/shared/lib/sound'
import { Button } from '@/shared/components/ui/button'
import { useGameReview } from '../hooks/useGameReview'
import { browserStorage, getGame, type SavedGame } from '../lib/history'
import { defaultDepth, clampDepth, CONFIG } from '../lib/config'
import { formatEval } from '../lib/labelMeta'
import { SAMPLE_PGN, PENDING_PGN_KEY } from '../lib/sample'
import { EvalGraph } from './EvalGraph'
import { LabelBadge } from './LabelBadge'
import { GameImport } from './GameImport'
import { MoveList } from './MoveList'
import { Summary } from './Summary'

export function ReviewWorkbench({ gameId, onSaved }: { gameId?: string; onSaved?: (game: SavedGame) => void }) {
  const [pgn, setPgn] = useState('')
  const [depth, setDepth] = useState<number>(CONFIG.depth.desktop)
  const [ply, setPly] = useState(0)
  const [missing, setMissing] = useState(false)
  const navigate = useNavigate()
  const { state, start, cancel, show } = useGameReview(onSaved)
  const result = state.status === 'done' ? state.result : null
  const running = state.status === 'running'

  // Depth bawaan bergantung perangkat; dibaca setelah mount agar HTML awal sama di semua perangkat.
  useEffect(() => setDepth(defaultDepth(window.matchMedia('(pointer: coarse)').matches)), [])
  useEffect(() => setPly(0), [result])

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

  useEffect(() => {
    if (!result) return
    const last = result.moves.length
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(last, p + 1))
      else if (e.key === 'Home') setPly(0)
      else if (e.key === 'End') setPly(last)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [result])

  const move = result && ply > 0 ? result.moves[ply - 1] : null
  const san = move?.san
  useEffect(() => { if (san) playMoveSound(san) }, [san, ply])

  return (
    <main className="page">
      <h1>Review game</h1>
      {missing && <p role="alert" className="error">Game tersimpan tidak ditemukan. Tempel PGN untuk menganalisis.</p>}

      <GameImport onPick={setPgn} disabled={running} />

      <section className="panel" aria-label="Masukkan game">
        <label htmlFor="pgn">PGN</label>
        <textarea id="pgn" rows={6} maxLength={50_000} value={pgn} onChange={(e) => setPgn(e.target.value)} placeholder="Tempel PGN di sini" />
        <div className="row">
          <label htmlFor="depth">Depth</label>
          <input id="depth" type="number" min={CONFIG.depth.min} max={CONFIG.depth.max} value={depth} onChange={(e) => setDepth(Number(e.target.value))} onBlur={() => setDepth(clampDepth(depth))} />
          <Button onClick={() => { const d = clampDepth(depth); setDepth(d); navigate({ to: '/review', search: {}, replace: true }); start(pgn, d) }} disabled={running || !pgn.trim()}>Analisis</Button>
          {running && <Button variant="outline" onClick={cancel}>Batal</Button>}
          <Button variant="outline" onClick={() => setPgn(SAMPLE_PGN)} disabled={running}>Contoh</Button>
        </div>
        {state.status === 'running' && (
          <p>
            <progress max={state.total || 1} value={state.done} /> <span className="mono">{state.done}/{state.total}</span>
          </p>
        )}
        {state.status === 'error' && <p role="alert" className="error">{state.message}</p>}
      </section>

      {result && (
        <section className="review" aria-label="Hasil analisis">
          <div className="board-col">
            <Board
              fen={result.fens[ply]}
              lastMove={move?.uci}
              check={!!san && /[+#]/.test(san)}
              bestMove={result.evals[ply].lines[0].pv[0]}
            />
            <div className="row nav">
              <Button variant="outline" aria-label="Ke awal" onClick={() => setPly(0)}>⏮</Button>
              <Button variant="outline" aria-label="Mundur" onClick={() => setPly((p) => Math.max(0, p - 1))}>◀</Button>
              <Button variant="outline" aria-label="Maju" onClick={() => setPly((p) => Math.min(result.moves.length, p + 1))}>▶</Button>
              <Button variant="outline" aria-label="Ke akhir" onClick={() => setPly(result.moves.length)}>⏭</Button>
            </div>
            <p className="now" aria-live="polite">
              {move ? (<><span className="mono">{move.san}</span> <LabelBadge label={move.label} /> </>) : 'Posisi awal '}
              <span className="mono">{formatEval(result.evals[ply].lines[0].eval)}</span>
            </p>
            <EvalGraph evals={result.evals} ply={ply} onSelect={setPly} />
          </div>
          <div className="side-col">
            <MoveList moves={result.moves} ply={ply} onSelect={setPly} />
            <Summary moves={result.moves} accuracy={result.accuracy} opening={result.opening} leftTheoryPly={result.leftTheoryPly} onSelect={setPly} />
          </div>
        </section>
      )}
    </main>
  )
}
