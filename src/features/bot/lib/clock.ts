import { Chess } from 'chess.js'
import type { GameEnd } from '@/features/opening-trainer'
import type { Color } from '@/shared/types/chess'

/** `min` menit per pihak, `inc` detik tambahan tiap langkah. */
export type TimeControl = { min: number; inc: number }

const tc = (min: number, inc = 0): TimeControl => ({ min, inc })
export const TIME_GROUPS = [
  { name: 'Bullet', controls: [tc(1), tc(1, 1), tc(2, 1)] },
  { name: 'Blitz', controls: [tc(3), tc(3, 2), tc(5)] },
  { name: 'Rapid', controls: [tc(10), tc(10, 5), tc(15, 10)] },
] as const

export const timeLabel = ({ min, inc }: TimeControl) => (inc ? `${min} + ${inc}` : `${min} min`)

/** m:ss, dengan persepuluh detik di bawah 10 detik. */
export function formatClock(ms: number): string {
  if (ms < 10_000) return `0:0${(Math.floor(ms / 100) / 10).toFixed(1)}`
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Hasil saat jam `flagged` habis. Lawan yang tinggal raja tidak bisa menang (remis). */
export function timeoutEnd(fen: string, flagged: Color, userColor: Color): GameEnd {
  const bareKing = new Chess(fen).board().flat().every((p) => !p || p.color === flagged || p.type === 'k')
  return { result: bareKing ? 'remis' : flagged === userColor ? 'kalah' : 'menang', reason: 'waktu' }
}
