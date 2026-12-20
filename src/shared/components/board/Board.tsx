import { useEffect, useRef } from 'react'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.brown.css'
import 'chessground/assets/chessground.cburnett.css'
import { surface } from '@/shared/lib/ui'
import { playSound, soundEvent } from '@/shared/lib/sound'
import { Chess } from 'chess.js'

type Props = {
  fen: string
  /** Langkah terakhir (UCI), disorot. */
  lastMove?: string
  /** Langkah terbaik engine (UCI), digambar sebagai panah. */
  bestMove?: string
  orientation?: 'white' | 'black'
  /** Sisimu, untuk membedakan bunyi langkahmu dan lawan. Bawaan: sisi di bawah papan. */
  mine?: 'white' | 'black'
  /** Sisi yang sedang diskak (raja disorot merah dan bergetar). */
  check?: boolean
  /** Bila ada, papan bisa dimainkan: `dests` = langkah legal per petak asal, `onMove` menerima UCI tanpa promosi. */
  interactive?: { dests: Map<Key, Key[]>; onMove: (uci: string) => void }
  /** Petak yang disorot sebagai petunjuk (lingkaran kuning). */
  highlight?: string
  /** Naikkan nilainya untuk memaksa papan memulihkan posisi dari `fen` (mis. setelah langkah ditolak). */
  resetKey?: number
  /** Lencana hasil langkah di pojok kanan-atas petak, ala chess.com: ✓ hijau atau ✗ merah. */
  mark?: { square: string; ok: boolean; /** Bila ada, isi SVG lencana (berpusat di 0,0, jari-jari 14) menggantikan ✓/✗. */ svg?: string }
}

const squares = (uci: string) => [uci.slice(0, 2), uci.slice(2, 4)] as [Key, Key]

const isKnightMove = ([a, b]: [Key, Key]) => {
  const dx = Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), dy = Math.abs(+a[1] - +b[1])
  return dx * dy === 2
}

/** Panah kuda berbentuk L ala chess.com: sisi panjang dulu, lalu sisi pendek. 100 satuan = 1 kotak, titik 0,0 = pojok kiri-atas kotak asal, digeser 50 ke tengah. */
function knightArrow([a, b]: [Key, Key], orientation: 'white' | 'black'): DrawShape {
  const f = orientation === 'white' ? 1 : -1
  const dx = (b.charCodeAt(0) - a.charCodeAt(0)) * 100 * f
  const dy = (+a[1] - +b[1]) * 100 * f
  const [cx, cy] = Math.abs(dx) > Math.abs(dy) ? [dx, 0] : [0, dy] // sudut L
  const [ux, uy] = [Math.sign(dx - cx), Math.sign(dy - cy)] // arah sisi terakhir
  const [tx, ty] = [dx, dy] // ujung panah (tengah kotak tujuan, sama seperti Chessground)
  const [bx, by] = [tx - ux * 47, ty - uy * 47] // pangkal kepala panah
  const c = '#15781B'
  const html = `<g opacity="0.6" transform="translate(50 50)"><path d="M0 0L${cx} ${cy}L${bx} ${by}" stroke="${c}" stroke-width="15.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><polygon points="${tx},${ty} ${bx - uy * 31},${by + ux * 31} ${bx + uy * 31},${by - ux * 31}" fill="${c}"/></g>`
  return { orig: a, customSvg: { html } }
}

function markBadge(orig: Key, ok: boolean, svg?: string): DrawShape {
  if (svg) return { orig, customSvg: { html: `<g transform="translate(86 14) scale(1.05)"><circle r="14" fill="#fff" transform="scale(1.12)"/>${svg}</g>` } }
  const c = ok ? '#16a34a' : '#dc2626'
  const glyph = ok ? 'M-6 0L-2 5L7 -5' : 'M-5 -5L5 5M5 -5L-5 5'
  const html = `<g transform="translate(86 14)"><circle r="14" fill="${c}" stroke="#fff" stroke-width="3"/><path d="${glyph}" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`
  return { orig, customSvg: { html } }
}

/** Lencana skakmat di petak raja yang kalah: siluet raja roboh, ala chess.com. */
const MATE_SVG = '<g transform="scale(1.08)"><circle r="14" fill="#e02828"/><path transform="rotate(-90)" fill="#fff" stroke="#fff" stroke-width=".6" stroke-linejoin="round" d="M-1.3 -11h2.6v2h2.2v2.4h-2.2v1.1H5L3.2 .5h1.3v2.3H3L4.6 6.2H7v4H-7v-4h2.4L-3 2.8h-1.5V.5h1.3L-5 -5.5h3.7v-1.1h-2.2V-9h2.2z"/></g>'

function matedKing(fen: string): Key | undefined {
  try {
    const c = new Chess(fen)
    return c.isCheckmate() ? (c.findPiece({ type: 'k', color: c.turn() })[0] as Key) : undefined
  } catch {
    return undefined // FEN tak lengkap (mis. tanpa raja): tanpa lencana
  }
}

/** Papan hanya-lihat, atau bisa dimainkan bila `interactive` diberikan. Satu-satunya berkas yang menyentuh Chessground (GPL-3.0), jadi mudah diganti. */
export function Board({ fen, lastMove, bestMove, orientation = 'white', check, interactive, highlight, resetKey, mark, mine }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const onMove = useRef(interactive?.onMove)
  onMove.current = interactive?.onMove
  const playOwn = useRef<(uci: string) => void>(undefined) // diisi tiap render, dipakai handler Chessground
  const dests = interactive?.dests

  useEffect(() => {
    api.current = Chessground(el.current!, {
      // Chessground memasang event papan hanya saat dibuat, jadi `viewOnly` tidak bisa diubah lewat set().
      // Papan interaktif atau tidak tetap sepanjang hidup komponen.
      viewOnly: !onMove.current,
      coordinates: true,
      addPieceZIndex: true, // bidak 3D saling menutupi: yang lebih dekat harus di atas
      animation: { enabled: true, duration: 180 },
      draggable: { showGhost: false },
      premovable: { enabled: false },
      movable: { free: false, color: 'both', events: { after: (orig, dest) => { playOwn.current?.(orig + dest); onMove.current?.(orig + dest) } } },
    })
    return () => {
      api.current?.destroy()
      api.current = null
    }
  }, [])

  const checked = check ? (fen.split(' ')[1] === 'b' ? 'black' : 'white') : undefined

  // Satu-satunya tempat bunyi langkah: saat bidak digerakkan di papan, atau saat posisi berubah dari luar.
  const prevFen = useRef(fen)
  const heard = useRef<string>(undefined) // posisi yang bunyinya sudah diputar saat digerakkan
  useEffect(() => { heard.current = undefined }, [resetKey])
  useEffect(() => {
    const prev = prevFen.current
    prevFen.current = fen
    const placement = fen.split(' ')[0]
    if (prev.split(' ')[0] === placement) return
    if (heard.current !== placement) playSound(soundEvent(prev, fen, lastMove, mine ?? orientation))
    heard.current = undefined
  }, [fen]) // eslint-disable-line react-hooks/exhaustive-deps

  playOwn.current = (uci: string) => {
    try {
      const c = new Chess(fen)
      c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) }) // promosi belum dipilih: melempar, bunyinya menyusul
      playSound(soundEvent(fen, c.fen(), uci, mine ?? orientation))
      heard.current = c.fen().split(' ')[0]
    } catch { /* tanpa bunyi di sini */ }
  }

  useEffect(() => {
    const best = bestMove ? squares(bestMove) : null
    const shapes: DrawShape[] = []
    if (best) shapes.push(isKnightMove(best) ? knightArrow(best, orientation) : { orig: best[0], dest: best[1], brush: 'green' })
    if (mark) shapes.push(markBadge(mark.square as Key, mark.ok, mark.svg))
    const mated = matedKing(fen)
    if (mated) shapes.push(markBadge(mated, false, MATE_SVG))
    if (highlight) shapes.push({ orig: highlight as Key, brush: 'yellow' })
    api.current?.set({
      fen,
      orientation,
      check: checked,
      movable: { dests: dests ?? new Map() },
      lastMove: lastMove ? squares(lastMove) : undefined,
      drawable: { autoShapes: shapes },
    })
  }, [fen, lastMove, bestMove, orientation, checked, dests, highlight, resetKey, mark?.square, mark?.ok, mark?.svg])

  return (
    <div className={`board-frame ${surface} w-[min(100%,560px)] overflow-hidden`}>
      <div ref={el} className="board aspect-square w-full" data-check={checked} data-grab={dests?.size ? (fen.split(' ')[1] === 'b' ? 'black' : 'white') : undefined} />
    </div>
  )
}
