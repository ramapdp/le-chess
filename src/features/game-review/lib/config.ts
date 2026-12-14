/** Semua parameter yang bisa disetel. Kalibrasi hanya boleh mengubah berkas ini, bukan logika. */
export const CONFIG = {
  winPctK: 0.00368208,
  thresholds: { excellent: 2, good: 5, inaccuracy: 10, mistake: 20 },
  accuracy: { a: 103.1668, b: 0.04354, c: 3.1669, harmonicFloor: 1 },
  great: { minGap: 15 },
  brilliant: { maxWinBefore: 90, minWinAfter: 45, minMaterialDeficit: 3 },
  miss: { minWinBefore: 65 },
  sacrificeMaxPly: 6,
  maxPly: 600,
  // min 12: pada depth 10 Bxd7+ (Opera Game) salah berlabel Blunder; lihat catatan kalibrasi.
  depth: { desktop: 14, touch: 12, min: 12, max: 30 },
} as const

export function defaultDepth(isTouch: boolean): number {
  return isTouch ? CONFIG.depth.touch : CONFIG.depth.desktop
}

/** Membatasi depth ke rentang yang aman untuk label; nilai bukan angka jatuh ke batas bawah. */
export function clampDepth(d: number): number {
  const { min, max } = CONFIG.depth
  return Number.isFinite(d) ? Math.min(max, Math.max(min, Math.round(d))) : min
}
