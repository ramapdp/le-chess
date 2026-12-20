import type { AnalyzedMove, MoveLabel } from '@/shared/types/chess'
import { type Msg } from '@/shared/i18n'

/** Simbol dan nama tiap label. Warna ada di theme.css (`.label-<nama>`); simbol memastikan label tidak bergantung warna saja. */
export const LABEL_META: Record<MoveLabel, { symbol: string; name: Msg }> = {
  brilliant: { symbol: '!!', name: 'Brilliant' },
  great: { symbol: '!', name: 'Great' },
  best: { symbol: '★', name: 'Best' },
  excellent: { symbol: '✓', name: 'Excellent' },
  good: { symbol: '·', name: 'Good' },
  book: { symbol: 'B', name: 'Book' },
  inaccuracy: { symbol: '?!', name: 'Inaccuracy' },
  mistake: { symbol: '?', name: 'Mistake' },
  miss: { symbol: '✕', name: 'Miss' },
  blunder: { symbol: '??', name: 'Blunder' },
}

/** Warna lencana, mengikuti chess.com. */
export const LABEL_COLOR: Record<MoveLabel, string> = {
  brilliant: '#26c2a3', great: '#749bbf', best: '#81b64c', excellent: '#81b64c', good: '#96af8b',
  book: '#a88865', inaccuracy: '#f7c631', mistake: '#ffa459', miss: '#ff7769', blunder: '#fa412d',
}

const text = (t: string, size: number) =>
  `<text text-anchor="middle" dominant-baseline="central" y="1" font-size="${size}" font-weight="900" font-family="Arial,sans-serif" fill="#fff">${t}</text>`
const page = (d: number) => `<path d="M0 -5Q${3 * d} -7.5 ${8 * d} -6V5.5Q${3 * d} 4.5 0 7Z" fill="#fff"/>`

/** Gambar putih di dalam lencana, koordinat berpusat di 0,0 (lingkaran jari-jari 14). */
const GLYPH: Record<MoveLabel, string> = {
  brilliant: text('!!', 19),
  great: text('!', 21),
  best: `<polygon points="STAR" fill="#fff"/>`,
  excellent: '<path transform="translate(-7.5 -7.5) scale(.63)" fill="#fff" d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/>',
  good: '<path d="M-6 0.5L-2 4.5L6 -4" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  book: page(-1) + page(1),
  inaccuracy: text('?!', 15),
  mistake: text('?', 21),
  miss: '<path d="M-5 -5L5 5M5 -5L-5 5" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>',
  blunder: text('??', 17),
}
GLYPH.best = GLYPH.best.replace('STAR', '0.00,-8.50 2.12,-2.91 8.08,-2.63 3.42,1.11 5.00,6.88 0.00,3.60 -5.00,6.88 -3.42,1.11 -8.08,-2.63 -2.12,-2.91')

/** Isi SVG lencana (lingkaran berwarna + gambar), berpusat di 0,0. Dipakai LabelBadge dan papan. */
export const labelBadgeSvg = (l: MoveLabel) => `<circle r="14" fill="${LABEL_COLOR[l]}"/>${GLYPH[l]}`

export const LABEL_ORDER = Object.keys(LABEL_META) as MoveLabel[]

const empty = () => Object.fromEntries(LABEL_ORDER.map((l) => [l, 0])) as Record<MoveLabel, number>

/** Jumlah tiap label per pemain. Ply ganjil = putih. */
export function labelCounts(moves: AnalyzedMove[]): { white: Record<MoveLabel, number>; black: Record<MoveLabel, number> } {
  const out = { white: empty(), black: empty() }
  for (const m of moves) out[m.ply % 2 === 1 ? 'white' : 'black'][m.label]++
  return out
}

/** Langkah yang layak dilompati di daftar momen kunci. */
export function keyMoments(moves: AnalyzedMove[]): AnalyzedMove[] {
  return moves.filter((m) => m.label === 'blunder' || m.label === 'mistake' || m.label === 'miss')
}

/** Teks evaluasi dari sudut pandang putih: "+0.34", "-1.20", "#3", "#-2". */
export function formatEval(e: { cp: number } | { mate: number }): string {
  if ('mate' in e) return `#${e.mate}`
  const v = (e.cp / 100).toFixed(2)
  return e.cp > 0 ? `+${v}` : v
}
