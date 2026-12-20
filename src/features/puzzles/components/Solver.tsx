import { createElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { queenPromo } from '@/features/opening-trainer/lib/play'
import { playMoveSound } from '@/shared/lib/sound'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { boardCol, fullGrid, panel, row, stack, surface } from '@/shared/lib/ui'
import type { Puzzle } from '../lib/puzzles'
import { THEME_LABELS } from '../lib/lichess'

const REPLY_MS = 500
const AUTO_NEXT_MS = 450
const WRONG_MS = 700 // lama langkah salah terlihat sebelum bidak meluncur kembali
const PROMO = ['q', 'r', 'b', 'n'] as const
const GLYPH = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }

const sanOf = (fen: string, uci: string) => new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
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
export function Solver({ puzzle: p, auto, onScore, onNext, nextLabel = 'Puzzle berikutnya', top }: Props) {
  const [step, setStep] = useState(0) // langkah dalam `line` yang sudah dimainkan
  const [status, setStatus] = useState<Status>('solving')
  const [hinted, setHinted] = useState(false)
  const [spoiled, setSpoiled] = useState(false)
  const [rev, setRev] = useState(0)
  const [mark, setMark] = useState<{ square: string; ok: boolean } | null>(null)
  const [promo, setPromo] = useState<string | null>(null) // langkah pion menunggu pilihan bidak
  const scored = useRef(false)

  const replaying = status === 'solving' && step % 2 === 1 // giliran balasan otomatis lawan
  const fen = useMemo(() => {
    const c = new Chess(p.fen)
    for (const u of p.line.slice(0, step)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    return c.fen()
  }, [p, step])

  useEffect(() => {
    if (!replaying) return
    const id = setTimeout(() => {
      playMoveSound(sanOf(fen, p.line[step]))
      setMark(null)
      setStep((s) => s + 1)
    }, REPLY_MS)
    return () => clearTimeout(id)
  }, [replaying, step, fen, p])

  const wrongShown = mark?.ok === false
  useEffect(() => {
    if (!wrongShown || auto) return
    const id = setTimeout(() => { setMark(null); setRev((r) => r + 1) }, WRONG_MS)
    return () => clearTimeout(id)
  }, [wrongShown, auto])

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
    playMoveSound(c.history()[0])
    const square = uci.slice(2, 4)
    if (uci === p.line[step] || mate) {
      setMark({ square, ok: true })
      setStatus('solving') // mat apa pun diterima, seperti di Lichess
      if (mate || step + 1 >= p.line.length) {
        setStatus('solved')
        score(!spoiled)
      }
      if (!mate) setStep(step + 1) // efek `replaying` memainkan balasan lawan
      return
    }
    setStatus('wrong')
    spoil()
    setMark({ square, ok: false }) // bidak tetap di petak tujuan sebentar, lalu efek WRONG_MS mengembalikannya
    if (auto) setRev((r) => r + 1)
  }

  const side = p.color === 'w' ? 'Putih' : 'Hitam'
  const expected = p.line[step]
  const banner =
    status === 'solved' ? { bg: 'bg-green-300', title: 'Puzzle selesai!', sub: spoiled ? 'Kali ini tanpa poin rating.' : 'Rating naik, lanjut ke berikutnya.' }
    : status === 'wrong' ? { bg: 'bg-accent-2', title: 'Bukan itu', sub: auto ? 'Satu nyawa hilang.' : 'Coba langkah lain.' }
    : status === 'shown' ? { bg: 'bg-accent', title: 'Solusi ditampilkan', sub: 'Panah hijau menunjukkan langkahnya.' }
    : { bg: 'bg-white', title: 'Giliranmu', sub: `Cari langkah terbaik untuk ${side}.` }

  return (
    <section className={fullGrid} aria-label="Puzzle">
      <div className={cn(boardCol, '[--board-off:10rem]')}>
        <div className="relative">
        <Board
          mark={mark ?? undefined}
          fen={fen}
          orientation={p.color === 'w' ? 'white' : 'black'}
          lastMove={step > 0 ? p.line[step - 1] : p.lastMove}
          check={new Chess(fen).inCheck()}
          interactive={{ dests, onMove }}
          highlight={hinted && status === 'solving' ? expected?.slice(0, 2) : undefined}
          bestMove={status === 'shown' ? expected : undefined}
          resetKey={rev}
        />
        {promo && (
          <div className="promo-pick cg-wrap" role="dialog" aria-label="Pilih bidak promosi" onClick={() => { setPromo(null); setRev((r) => r + 1) }}>
            {PROMO.map((t) => (
              <button key={t} type="button" aria-label={GLYPH[t]} onClick={(e) => { e.stopPropagation(); onMove(promo + t) }}>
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
            Tingkat {p.rating}
            {p.themes && p.themes.length > 0 && <> · {p.themes.map((t) => THEME_LABELS[t] ?? t).join(', ')}</>}
            {p.source === 'game' && <><br />Di game aslinya kamu bermain <strong>{p.san}</strong> (langkah {Math.ceil((p.ply ?? 1) / 2)}).</>}
          </p>
          {!auto && (status === 'solved' || status === 'shown') && p.explain && <p className="text-[.9rem]">{p.explain}</p>}
          {auto ? null : status === 'solved' || status === 'shown' ? (
            <div className={row}>
              <Button onClick={onNext}>{nextLabel}</Button>
              {p.gameId && <Button asChild variant="outline"><Link to="/review" search={{ game: p.gameId }}>Lihat di review</Link></Button>}
            </div>
          ) : (
            <div className={row}>
                            <Button variant="outline" disabled={replaying} onClick={() => { setHinted(true); spoil() }}>Petunjuk</Button>
              <Button variant="outline" disabled={replaying} onClick={() => { spoil(); setStatus('shown'); setHinted(false) }}>Solusi</Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
