import { Chess } from 'chess.js'
import type { EcoLinesData } from '@/features/openings/lib/buildEco'
import type { Color } from '@/shared/types/chess'

export type EcoLine = { id: number; eco: string; name: string; pgn: string; plies: number }
export type Family = { name: string; lines: EcoLine[] }

export const tokens = (pgn: string) => pgn.split(/\s+/).filter((t) => t && !/^\d+\.(\.\.)?$/.test(t))

export function parseLines(data: EcoLinesData): EcoLine[] {
  return data.lines.map(([eco, name, pgn], id) => ({ id, eco, name, pgn, plies: tokens(pgn).length }))
}

/** PGN jalur -> langkah UCI. Dipanggil hanya untuk satu jalur terpilih. */
export function lineToUci(pgn: string): string[] {
  const chess = new Chess()
  return tokens(pgn).map((san) => {
    const m = chess.move(san)
    return m.from + m.to + (m.promotion ?? '')
  })
}

/** Jalur lain yang melanjutkan `trained` (n ply pertama dari `line`) lebih dalam; terpendek dulu, paling banyak `max`. */
export function extensions(lines: EcoLine[], line: EcoLine, trained = line.plies, max = 3): EcoLine[] {
  const base = tokens(line.pgn).slice(0, trained)
  return lines
    .filter((l) => l.plies > base.length && tokens(l.pgn).slice(0, base.length).every((t, i) => t === base[i]))
    .sort((a, b) => a.plies - b.plies || a.name.localeCompare(b.name))
    .slice(0, max)
}

export const familyOf = (name: string) => name.split(':')[0].trim()

/** Keluarga terbanyak dulu (lalu nama); di dalam keluarga, varian terpendek dulu. */
export function groupFamilies(lines: EcoLine[]): Family[] {
  const map = new Map<string, EcoLine[]>()
  for (const l of lines) {
    const f = familyOf(l.name)
    let arr = map.get(f)
    if (!arr) map.set(f, (arr = []))
    arr.push(l)
  }
  return [...map]
    .map(([name, ls]) => ({ name, lines: ls.sort((a, b) => a.plies - b.plies || a.name.localeCompare(b.name)) }))
    .sort((a, b) => b.lines.length - a.lines.length || a.name.localeCompare(b.name))
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Mencari nama atau kode ECO, tanpa diakritik dan huruf besar-kecil. Query kosong -> []. */
export function searchLines(lines: EcoLine[], query: string): EcoLine[] {
  const q = fold(query.trim())
  if (!q) return []
  return lines.filter((l) => fold(l.name).includes(q) || fold(l.eco).includes(q))
}

/** Sisi yang memainkan langkah terakhir jalur (jumlah ply ganjil -> putih). */
export const autoColor = (plies: number): Color => (plies % 2 === 1 ? 'w' : 'b')

export const userSteps = (plies: number, color: Color): number =>
  color === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2)

/** Warna yang diminta bila memberi pengguna minimal satu langkah; selain itu otomatis. */
export const resolveColor = (plies: number, color?: Color): Color =>
  color && userSteps(plies, color) > 0 ? color : autoColor(plies)

let cached: Promise<EcoLine[]> | null = null

/** Memuat `/eco-lines.json` sekali per sesi. Kegagalan tidak disimpan, jadi pemanggilan berikutnya mencoba lagi. */
export function loadEcoLines(): Promise<EcoLine[]> {
  if (!cached) {
    const p = fetch('/eco-lines.json')
      .then((r) => {
        if (!r.ok) throw new Error(`eco-lines.json: HTTP ${r.status}`)
        return r.json() as Promise<EcoLinesData>
      })
      .then(parseLines)
    p.catch(() => {
      if (cached === p) cached = null
    })
    cached = p
  }
  return cached
}
