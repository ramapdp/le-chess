import type { Msg } from '@/shared/i18n'

export type Phase = 'opening' | 'middle' | 'end'
export const PHASES: readonly Phase[] = ['opening', 'middle', 'end']
export const PHASE_LABEL: Record<Phase, Msg> = {
  opening: 'Pembukaan',
  middle: 'Permainan menengah',
  end: 'Akhir permainan',
}

/** 12 langkah pertama = pembukaan; akhir = material non-pion gabungan kedua sisi <= endMaterial. */
export const PHASE_CONFIG = { openingPlies: 24, endMaterial: 13 } as const

const VALUE: Record<string, number> = { n: 3, b: 3, r: 5, q: 9 }

/** Jumlah nilai bidak selain pion dan raja, kedua sisi, dari FEN. */
export function nonPawnMaterial(fen: string): number {
  let sum = 0
  for (const ch of fen.split(' ')[0]) sum += VALUE[ch.toLowerCase()] ?? 0
  return sum
}

/** `ply` = nomor ply (1-based) dari langkah yang dimainkan dari `fen`. */
export function phaseOf(fen: string, ply: number): Phase {
  if (ply <= PHASE_CONFIG.openingPlies) return 'opening'
  return nonPawnMaterial(fen) <= PHASE_CONFIG.endMaterial ? 'end' : 'middle'
}
