import { useEffect, useMemo, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import type { Key } from 'chessground/types'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { loadEco, type Eco } from '../lib/eco'
import { OpeningBadge } from './OpeningBadge'

const epdOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const parseUci = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

function replay(path: string[]) {
  const chess = new Chess()
  for (const u of path) chess.move(parseUci(u)) // path hanya berisi langkah legal
  return chess
}

export function OpeningExplorer() {
  const [eco, setEco] = useState<Eco | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [path, setPath] = useState<string[]>([])

  useEffect(() => {
    let live = true
    setFailed(false)
    loadEco().then(
      (e) => live && setEco(e),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [attempt])

  const chess = useMemo(() => replay(path), [path])
  const fen = chess.fen()
  const epd = epdOf(fen)

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    for (const m of chess.moves({ verbose: true })) map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    return map
  }, [chess])

  const identified = useMemo(() => (eco ? eco.identify(path) : null), [eco, path])
  const inTheory = eco ? eco.isBookPosition(epd) : false

  const rows = useMemo(() => {
    if (!eco) return []
    return eco
      .nextMoves(epd)
      .map((uci) => {
        const c = new Chess(fen)
        const m = c.move(parseUci(uci))
        return { uci, san: m.san, name: eco.openingAt(epdOf(c.fen()))?.name ?? null }
      })
      .sort((a, b) => a.san.localeCompare(b.san))
  }, [eco, epd, fen])

  const play = (uci: string) => setPath((p) => [...p, uci])
  const onBoardMove = (uci: string) => {
    const to = uci.slice(2, 4)
    const pawn = chess.get(uci.slice(0, 2) as Square)?.type === 'p'
    // ponytail: promosi selalu ke ratu (data ECO tidak memuat promosi bawah); dialog pilihan bila nanti dibutuhkan.
    play(pawn && (to[1] === '8' || to[1] === '1') ? `${uci}q` : uci)
  }

  const text = chess.history().map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${s}` : s)).join(' ')

  return (
    <main className="page">
      <h1>Bukaan</h1>
      <section className="review" aria-label="Explorer bukaan">
        <div className="board-col">
          <Board
            fen={fen}
            lastMove={path.at(-1)}
            check={chess.inCheck()}
            interactive={{ dests, onMove: onBoardMove }}
          />
          <div className="row nav">
            <Button variant="outline" aria-label="Ke awal" disabled={!path.length} onClick={() => setPath([])}>⏮</Button>
            <Button variant="outline" aria-label="Mundur" disabled={!path.length} onClick={() => setPath((p) => p.slice(0, -1))}>◀</Button>
          </div>
        </div>
        <div className="side-col">
          <div className="card explorer-info" aria-live="polite">
            {eco && path.length > 0 && <OpeningBadge opening={identified?.opening ?? null} />}
            <p className="mono">{text || 'Posisi awal'}</p>
          </div>
          <div className="card explorer-moves" aria-live="polite">
            {failed ? (
              <>
                <p role="alert" className="error">Data bukaan gagal dimuat. Papan tetap bisa dimainkan.</p>
                <Button onClick={() => setAttempt((a) => a + 1)}>Coba lagi</Button>
              </>
            ) : !eco ? (
              <p>Memuat data bukaan…</p>
            ) : !inTheory ? (
              <p>Di luar teori ECO.</p>
            ) : rows.length === 0 ? (
              <p>Tidak ada lanjutan di data ECO.</p>
            ) : (
              <ul>
                {rows.map((r) => (
                  <li key={r.uci}>
                    <button type="button" className="move-btn" onClick={() => play(r.uci)}>
                      <span className="mono">{r.san}</span>
                      <span>{r.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
