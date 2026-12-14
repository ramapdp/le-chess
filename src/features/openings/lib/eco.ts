import { Chess } from 'chess.js'
import type { Opening } from '@/shared/types/chess'
import type { EcoData } from './buildEco'

export type Identified = { opening: Opening | null; leftTheoryPly: number | null }

export type Eco = {
  /** Bukaan terdalam di jalur dan ply pertama (1-based) yang posisinya di luar data; null bila semua masih teori. */
  identify(uciMoves: string[]): Identified
  isBookPosition(epd: string): boolean
  openingAt(epd: string): Opening | null
  /** Langkah lanjutan (UCI) menurut data ECO; kosong bila tidak ada. */
  nextMoves(epd: string): string[]
}

export function createEco(data: EcoData): Eco {
  const known = (epd: string) => Object.hasOwn(data.positions, epd)
  return {
    isBookPosition: known,
    openingAt: (epd) => (known(epd) ? data.positions[epd] : null),
    nextMoves: (epd) => (Object.hasOwn(data.next, epd) ? data.next[epd] : []),
    identify(uciMoves) {
      const chess = new Chess()
      let opening: Opening | null = null
      for (const [i, uci] of uciMoves.entries()) {
        chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
        const epd = chess.fen().split(' ').slice(0, 4).join(' ')
        if (!known(epd)) return { opening, leftTheoryPly: i + 1 }
        opening = data.positions[epd] ?? opening
      }
      return { opening, leftTheoryPly: null }
    },
  }
}

let cached: Promise<Eco> | null = null

/** Memuat `/eco.json` sekali per sesi. Kegagalan tidak disimpan, jadi pemanggilan berikutnya mencoba lagi. */
export function loadEco(): Promise<Eco> {
  if (!cached) {
    const p = fetch('/eco.json')
      .then((r) => {
        if (!r.ok) throw new Error(`eco.json: HTTP ${r.status}`)
        return r.json() as Promise<EcoData>
      })
      .then(createEco)
    p.catch(() => {
      if (cached === p) cached = null
    })
    cached = p
  }
  return cached
}
