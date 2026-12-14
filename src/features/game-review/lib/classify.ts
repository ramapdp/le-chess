import type { Color, MoveEval, MoveLabel } from '@/shared/types/chess'
import { CONFIG } from './config'

/** Peluang menang putih (0-100). mate: hanya tandanya yang dipakai (mate 0 dianggap hitam menang). */
export function winPct(e: MoveEval): number {
  if ('mate' in e) return e.mate > 0 ? 100 : 0
  return 50 + 50 * (2 / (1 + Math.exp(-CONFIG.winPctK * e.cp)) - 1)
}

export function moverWin(e: MoveEval, color: Color): number {
  const w = winPct(e)
  return color === 'w' ? w : 100 - w
}

/** Kehilangan peluang menang bagi pemain yang melangkah. `before` dan `after` dari sudut pandang putih. */
export function moveLoss(before: MoveEval, after: MoveEval, color: Color): number {
  return Math.max(0, moverWin(before, color) - moverWin(after, color))
}

export function baseLabel(loss: number, isBest: boolean): MoveLabel {
  const t = CONFIG.thresholds
  if (isBest) return 'best'
  if (loss <= t.excellent) return 'excellent'
  if (loss <= t.good) return 'good'
  if (loss <= t.inaccuracy) return 'inaccuracy'
  if (loss <= t.mistake) return 'mistake'
  return 'blunder'
}

export function moveAccuracy(loss: number): number {
  const { a, b, c } = CONFIG.accuracy
  return Math.min(100, Math.max(0, a * Math.exp(-b * loss) - c))
}

/** Rata-rata dari rata-rata aritmetika dan harmonik. null bila tidak ada langkah. */
export function playerAccuracy(accs: number[]): number | null {
  if (accs.length === 0) return null
  const n = accs.length
  const arith = accs.reduce((s, x) => s + x, 0) / n
  const floor = CONFIG.accuracy.harmonicFloor
  const harmonic = n / accs.reduce((s, x) => s + 1 / Math.max(x, floor), 0)
  return Math.round(((arith + harmonic) / 2) * 10) / 10
}
