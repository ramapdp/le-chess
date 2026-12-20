import { Chess } from 'chess.js'
import { USER_KEYS } from './importTypes'
import { tr } from '@/shared/i18n'

export type PlayerInfo = {
  white: string
  black: string
  whiteElo: string | null
  blackElo: string | null
  /** Mis. "10+5" atau "3 mnt"; null bila tidak ada atau game korespondensi. */
  timeControl: string | null
  increment: number
  /** Sisa waktu (detik) setelah tiap ply, dari komentar `[%clk]`; kosong bila PGN tanpa jam. */
  clocks: number[]
  /** Sisi akun yang pernah dipakai impor; null bila tidak ada yang cocok. */
  mine: 'white' | 'black' | null
}

const name = (v: string | undefined, fb: string) => (v && v !== '?' ? v : fb)
const elo = (v: string | undefined) => (v && /^\d+$/.test(v) ? v : null)

export function parsePlayers(pgn: string, usernames: string[] = []): PlayerInfo {
  let h: Record<string, string | undefined> = {}
  try {
    const c = new Chess()
    c.loadPgn(pgn)
    h = c.getHeaders()
  } catch {
    // PGN rusak: tampilkan nama bawaan
  }
  const tc = /^(\d+)(?:\+(\d+))?$/.exec(h.TimeControl ?? '')
  const base = tc ? Number(tc[1]) : 0
  const white = name(h.White, 'Putih')
  const black = name(h.Black, 'Hitam')
  const names = usernames.map((u) => u.trim().toLowerCase()).filter(Boolean)
  return {
    white,
    black,
    whiteElo: elo(h.WhiteElo),
    blackElo: elo(h.BlackElo),
    timeControl: tc ? `${base % 60 === 0 ? base / 60 : tr('{n} dtk', { n: base })}${tc[2] ? `+${tc[2]}` : ''}` : null,
    increment: tc?.[2] ? Number(tc[2]) : 0,
    clocks: [...pgn.matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3]),
    mine: names.includes(white.toLowerCase()) ? 'white' : names.includes(black.toLowerCase()) ? 'black' : null,
  }
}

export function savedUsernames(): string[] {
  try {
    return Object.values(USER_KEYS).map((k) => window.localStorage.getItem(k) ?? '')
  } catch {
    return []
  }
}

export function fmtClock(s: number): string {
  const t = Math.round(s)
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

/** Sisa waktu pemain `side` setelah ply `ply` (0 = awal); waktu yang dipakai di langkah itu bila ply milik side. */
export function clockAt(p: PlayerInfo, ply: number, side: 'white' | 'black'): { left: number; used: number | null } | null {
  const own = side === 'white' ? 1 : 0 // indeks ply (1-based) putih ganjil
  let i = ply - 1
  if (i >= 0 && i % 2 !== (own ? 0 : 1)) i -= 1
  if (i < 0 || p.clocks[i] === undefined) return null
  const prev = p.clocks[i - 2]
  const justMoved = i === ply - 1
  return { left: p.clocks[i], used: justMoved && prev !== undefined ? Math.max(0, prev + p.increment - p.clocks[i]) : null }
}
