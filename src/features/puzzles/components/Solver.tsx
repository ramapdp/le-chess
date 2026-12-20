import { createElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { retranslate } from '@/features/game-review'
import { Link } from '@tanstack/react-router'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { queenPromo } from '@/features/opening-trainer/lib/play'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { boardCol, fullGrid, panel, row, stack, surface } from '@/shared/lib/ui'
import type { Puzzle } from '../lib/puzzles'
import { THEME_LABELS } from '../lib/lichess'
import { tr } from '@/shared/i18n'

const REPLY_MS = 500
const AUTO_NEXT_MS = 450
const PROMO = ['q', 'r', 'b', 'n'] as const
const GLYPH = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }
const PIECE_NAME = { q: 'Ratu', r: 'Benteng', b: 'Gajah', n: 'Kuda' } as const

type Status = 'solving' | 'wrong' | 'solved' | 'shown'

type Props = {
  puzzle: Puzzle
  /** Mode Rush: salah langsung gagal tanpa coba lagi, benar langsung lanjut; tanpa petunjuk/solusi. */
  auto?: boolean
  /** Dipanggil sekali per puzzle. `clean` = benar tanpa salah langkah, petunjuk, atau solusi. */
  onScore: (clean: boolean) => void
  onNext: () => void
  nextLabel?: string
  /** Panel di atas kolom samping (statistik, timer). */
  top?: ReactNode
}

/** Satu puzzle: papan + panel. Pasang dengan `key={puzzle.id}` supaya keadaannya bersih tiap puzzle. */
export function Solver({ puzzle: p, auto, onScore, onNext, nextLabel = tr('Puzzle berikutnya'), top }: Props) {
  const [step, setStep] = useState(0) // langkah dalam `line` yang sudah dimainkan
  const [status, setStatus] = useState<Status>('solving')
  const [hinted, setHinted] = useState(false)
  const [spoiled, setSpoiled] = useState(false)
  const [rev, setRev] = useState(0)
  const [mark, setMark] = useState<{ square: string; ok: boolean } | null>(null)
  const [promo, setPromo] = useState<string | null>(null) // langkah pion menunggu pilihan bidak
  const [tried, setTried] = useState<string | null>(null) // langkah salah, tetap di papan sampai diulangi
  const scored = useRef(false)
  /** Mat lain di luar solusi yang juga diterima; menggantikan langkah solusi terakhir di papan. */
  const [altMate, setAltMate] = useState<string | null>(null)
  const played = useMemo(() => (altMate ? [...p.line.slice(0, step - 1), altMate] : p.line.slice(0, step)), [p, step, altMate])

  const replaying = status === 'solving' && step % 2 === 1 // giliran balasan otomatis lawan
  const fen = useMemo(() => {
    const c = new Chess(p.fen)
    for (const u of played) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    return c.fen()
  }, [p, played])

  useEffect(() => {
    if (!replaying) return
    const id = setTimeout(() => {
      setMark(null)
      setStep((s) => s + 1)
    }, REPLY_MS)
    return () => clearTimeout(id)
  }, [replaying, step, fen, p])

  const done = status === 'solved' || (auto && status === 'wrong')
  useEffect(() => {
    if (!auto || !done) return
    const id = setTimeout(onNext, status === 'solved' ? AUTO_NEXT_MS : 0)
    return () => clearTimeout(id)
  }, [auto, done, status, onNext])

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (!(status === 'solving' || (status === 'wrong' && !auto)) || replaying || mark || promo) return map
    for (const m of new Chess(fen).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [fen, status, replaying, auto, mark, promo])

  const shownFen = useMemo(() => {
    if (!tried) return fen
    const c = new Chess(fen)
    c.move({ from: tried.slice(0, 2), to: tried.slice(2, 4), promotion: tried[4] })
    return c.fen()
  }, [fen, tried])
  const retry = () => { setTried(null); setMark(null) }

  const score = (clean: boolean) => {
    if (scored.current) return
    scored.current = true
    onScore(clean)
  }
  const spoil = () => { setSpoiled(true); score(false) }

  const onMove = (raw: string) => {
    if (raw.length === 4 && queenPromo(fen, raw) !== raw) { setPromo(raw); return }
    setPromo(null)
    const uci = raw
    const c = new Chess(fen)
    const mate = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }) && c.isCheckmate()
    const square = uci.slice(2, 4)
    if (uci === p.line[step] || mate) {
      setMark({ square, ok: true })
      setStatus('solving') // mat apa pun diterima, seperti di Lichess
      if (mate || step + 1 >= p.line.length) {
        setStatus('solved')
        score(!spoiled)
      }
      if (mate && uci !== p.line[step]) setAltMate(uci)
      setStep(step + 1) // bila belum selesai, efek `replaying` memainkan balasan lawan
      return
    }
    setStatus('wrong')
    spoil()
    setMark({ square, ok: false })
    if (auto) setRev((r) => r + 1)
    else setTried(uci)
  }

  const side = p.color === 'w' ? tr('Putih') : tr('Hitam')
  const expected = p.line[step]
  const banner =
    status === 'solved' ? { bg: 'bg-soft', title: new Chess(fen).isCheckmate() ? tr('Skakmat!') : tr('Puzzle selesai!'), sub: spoiled ? tr('Kali ini tanpa poin rating.') : tr('Rating naik, lanjut ke berikutnya.') }
    : status === 'wrong' ? { bg: 'bg-danger', title: tr('Bukan itu'), sub: auto ? tr('Satu nyawa hilang.') : tr('Coba langkah lain.') }
    : status === 'shown' ? { bg: 'bg-mark', title: tr('Solusi ditampilkan'), sub: tr('Panah menunjukkan langkahnya.') }
    : { bg: 'bg-white', title: tr('Giliranmu'), sub: tr('Cari langkah terbaik untuk {side}.', { side }) }

  return (
    <section className={fullGrid} aria-label="Puzzle">
      {/* 14rem = mode + tema di atas papan (±200px) plus sedikit sisa di bawah, supaya papan muat tanpa menggulir. */}
      <div className={cn(boardCol, '[--board-off:14rem]')}>
        <div className="relative">
        <Board
          mark={mark ?? undefined}
          fen={shownFen}
          orientation={p.color === 'w' ? 'white' : 'black'}
          lastMove={tried ?? played.at(-1) ?? p.lastMove}
          check={new Chess(shownFen).inCheck()}
          interactive={{ dests, onMove }}
          highlight={hinted && !replaying && (status === 'solving' || status === 'wrong') ? expected?.slice(0, 2) : undefined}
          bestMove={status === 'shown' ? expected : undefined}
          resetKey={rev}
        />
        {promo && (
          <div className="promo-pick cg-wrap" role="dialog" aria-label={tr('Pilih bidak promosi')} onClick={() => { setPromo(null); setRev((r) => r + 1) }}>
            {PROMO.map((t) => (
              <button key={t} type="button" aria-label={tr(PIECE_NAME[t])} onClick={(e) => { e.stopPropagation(); onMove(promo + t) }}>
                {createElement('piece', { className: `${GLYPH[t]} ${p.color === 'w' ? 'white' : 'black'}` })}
              </button>
            ))}
          </div>
        )}
        </div>
      </div>
      <div className={stack}>
        {top}
        <div className={cn(surface, 'grid gap-[.15rem] p-4', banner.bg)} role="status">
          <strong className="text-xl font-black">{banner.title}</strong>
          <span>{banner.sub}</span>
        </div>
        <div className={panel}>
          <p className="text-[.9rem]">
            {tr('Tingkat {n}', { n: p.rating })}
            {p.themes && p.themes.length > 0 && <> · {p.themes.map((t) => (THEME_LABELS[t] ? tr(THEME_LABELS[t]) : t)).join(', ')}</>}
            {p.source === 'game' && <><br />{tr('Di game aslinya kamu bermain')} <strong>{p.san}</strong> {tr('(langkah {n}).', { n: Math.ceil((p.ply ?? 1) / 2) })}</>}
          </p>
          {!auto && (status === 'solved' || status === 'shown') && p.explain && <p className="text-[.9rem]">{retranslate(p.explain)}</p>}
          {auto ? null : status === 'solved' || status === 'shown' ? (
            <div className={row}>
              <Button onClick={onNext}>{nextLabel}</Button>
              {p.gameId && <Button asChild variant="outline"><Link to="/review" search={{ game: p.gameId }}>{tr('Lihat di review')}</Link></Button>}
            </div>
          ) : (
            <div className={row}>
              {tried
                ? <Button onClick={() => { retry(); setStatus('solving') }}>{tr('Ulangi langkah')}</Button>
                : <Button variant="outline" disabled={replaying} onClick={() => { setHinted(true); spoil() }}>{tr('Petunjuk')}</Button>}
              <Button variant="outline" disabled={replaying} onClick={() => { retry(); spoil(); setStatus('shown'); setHinted(false) }}>{tr('Solusi')}</Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
