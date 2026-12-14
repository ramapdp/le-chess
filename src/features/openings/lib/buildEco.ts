import { Chess } from 'chess.js'
// Impor relatif (bukan alias `@/`) dan `import type` agar berkas ini bisa dijalankan Node langsung oleh skrip build.
import type { Opening } from '../../../shared/types/chess'

export type EcoRow = { eco: string; name: string; pgn: string }

export type EcoData = {
  version: 1
  /** Kunci = EPD. Ada sebagai kunci = masih teori. Nilai non-null = posisi akhir sebuah baris ECO (bernama). */
  positions: Record<string, Opening | null>
  /** EPD -> langkah lanjutan (UCI) yang ada di data, terurut. */
  next: Record<string, string[]>
}

export type EcoLinesData = {
  version: 1
  /** [eco, nama, pgn] menurut urutan baris TSV (a sampai e). Indeks = id jalur latihan. */
  lines: [string, string, string][]
}

const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const byKey = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : a > b ? 1 : 0)

/** Baris pertama (header) dan baris kosong dilewati. Kolom `eco`, `name`, `pgn` dipisah tab. */
export function parseTsv(text: string): EcoRow[] {
  return text
    .split('\n')
    .slice(1)
    .filter((line) => line.trim())
    .map((line) => {
      const [eco, name, pgn, ...extra] = line.split('\t')
      if (!eco || !name || !pgn || extra.length) throw new Error(`Baris TSV tidak valid: ${line}`)
      return { eco, name, pgn }
    })
}

/**
 * Memutar tiap baris dari posisi awal. Posisi awal ikut sebagai kunci (tanpa nama) agar `next` dan
 * `isBookPosition` konsisten. Bila beberapa baris berakhir di posisi yang sama (transposisi),
 * nama baris pertama yang dijumpai dipakai.
 */
export function buildEco(rows: EcoRow[]): EcoData {
  const start = epd(new Chess().fen())
  const positions: Record<string, Opening | null> = { [start]: null }
  const next: Record<string, Set<string>> = {}

  for (const row of rows) {
    const chess = new Chess()
    let prev = start
    try {
      for (const token of row.pgn.split(/\s+/)) {
        if (!token || /^\d+\.(\.\.)?$/.test(token)) continue // lewati nomor langkah ("1." atau "1...")
        const m = chess.move(token)
        const here = epd(chess.fen())
        ;(next[prev] ??= new Set()).add(m.from + m.to + (m.promotion ?? ''))
        if (!(here in positions)) positions[here] = null
        prev = here
      }
    } catch (e) {
      throw new Error(`${row.eco} ${row.name}: ${(e as Error).message}`)
    }
    if (positions[prev] === null) positions[prev] = { eco: row.eco, name: row.name }
  }

  return {
    version: 1,
    positions: Object.fromEntries(Object.entries(positions).sort(byKey)),
    next: Object.fromEntries(
      Object.entries(next)
        .sort(byKey)
        .map(([k, v]) => [k, [...v].sort()]),
    ),
  }
}

/** Daftar jalur untuk latihan. PGN tidak diubah; UCI dihitung saat sesi dimulai. Legalitas sudah dijaga `buildEco`. */
export function buildLines(rows: EcoRow[]): EcoLinesData {
  return { version: 1, lines: rows.map((r) => [r.eco, r.name, r.pgn]) }
}
