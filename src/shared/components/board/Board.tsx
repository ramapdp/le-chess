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

/** Papan hanya-lihat. Satu-satunya berkas yang menyentuh Chessground (GPL-3.0), jadi mudah diganti. */
export function Board({ fen, lastMove, bestMove, orientation = 'white', check }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)

  useEffect(() => {
    api.current = Chessground(el.current!, { viewOnly: true, coordinates: true, animation: { enabled: false } })
    return () => {
      api.current?.destroy()
      api.current = null
    }
  }, [])

  const checked = check ? (fen.split(' ')[1] === 'b' ? 'black' : 'white') : undefined

  useEffect(() => {
    const best = bestMove ? squares(bestMove) : null
    api.current?.set({
      fen,
      orientation,
      check: checked,
      lastMove: lastMove ? squares(lastMove) : undefined,
      drawable: { autoShapes: !best ? [] : isKnightMove(best) ? [knightArrow(best, orientation)] : [{ orig: best[0], dest: best[1], brush: 'green' }] },
    })
  }, [fen, lastMove, bestMove, orientation, checked])

  return (
    <div className="board-frame">
      <div ref={el} className="board" data-check={checked} />
    </div>
  )
}
