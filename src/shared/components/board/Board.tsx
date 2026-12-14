import { useEffect, useRef } from 'react'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.brown.css'
import 'chessground/assets/chessground.cburnett.css'

type Props = {
  fen: string
  /** Langkah terakhir (UCI), disorot. */
  lastMove?: string
  /** Langkah terbaik engine (UCI), digambar sebagai panah. */
  bestMove?: string
  orientation?: 'white' | 'black'
  /** Sisi yang sedang diskak (raja disorot merah dan bergetar). */
  check?: boolean
  /** Bila ada, papan bisa dimainkan: `dests` = langkah legal per petak asal, `onMove` menerima UCI tanpa promosi. */
  interactive?: { dests: Map<Key, Key[]>; onMove: (uci: string) => void }
  /** Petak yang disorot sebagai petunjuk (lingkaran kuning). */
  highlight?: string
  /** Naikkan nilainya untuk memaksa papan memulihkan posisi dari `fen` (mis. setelah langkah ditolak). */
  resetKey?: number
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

/** Papan hanya-lihat, atau bisa dimainkan bila `interactive` diberikan. Satu-satunya berkas yang menyentuh Chessground (GPL-3.0), jadi mudah diganti. */
export function Board({ fen, lastMove, bestMove, orientation = 'white', check, interactive, highlight, resetKey }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const onMove = useRef(interactive?.onMove)
  onMove.current = interactive?.onMove
  const dests = interactive?.dests

  useEffect(() => {
    api.current = Chessground(el.current!, {
      // Chessground memasang event papan hanya saat dibuat, jadi `viewOnly` tidak bisa diubah lewat set().
      // Papan interaktif atau tidak tetap sepanjang hidup komponen.
      viewOnly: !onMove.current,
      coordinates: true,
      animation: { enabled: false },
      premovable: { enabled: false },
      movable: { free: false, color: 'both', events: { after: (orig, dest) => onMove.current?.(orig + dest) } },
    })
    return () => {
      api.current?.destroy()
      api.current = null
    }
  }, [])

  const checked = check ? (fen.split(' ')[1] === 'b' ? 'black' : 'white') : undefined

  useEffect(() => {
    const best = bestMove ? squares(bestMove) : null
    const shapes: DrawShape[] = []
    if (best) shapes.push(isKnightMove(best) ? knightArrow(best, orientation) : { orig: best[0], dest: best[1], brush: 'green' })
    if (highlight) shapes.push({ orig: highlight as Key, brush: 'yellow' })
    api.current?.set({
      fen,
      orientation,
      check: checked,
      movable: { dests: dests ?? new Map() },
      lastMove: lastMove ? squares(lastMove) : undefined,
      drawable: { autoShapes: shapes },
    })
  }, [fen, lastMove, bestMove, orientation, checked, dests, highlight, resetKey])

  return (
    <div className="board-frame">
      <div ref={el} className="board" data-check={checked} />
    </div>
  )
}
