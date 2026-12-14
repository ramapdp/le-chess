import type { AnalyzedMove, MoveLabel } from '@/shared/types/chess'

/** Simbol dan nama tiap label. Warna ada di theme.css (`.label-<nama>`); simbol memastikan label tidak bergantung warna saja. */
export const LABEL_META: Record<MoveLabel, { symbol: string; name: string }> = {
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
