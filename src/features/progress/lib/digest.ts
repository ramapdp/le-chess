import { KINDS, kindOfMove, type Kind, type SavedGame } from '@/features/game-review'
import { PHASES, phaseOf, type Phase } from '@/shared/lib/phase'
import type { Color, Opening } from '@/shared/types/chess'
import { PROGRESS } from './config'
import { sideOf } from './identity'

type KV = Pick<Storage, 'getItem' | 'setItem'>

export type PhaseStat = { moves: number; errors: number }
export type Digest = {
  /** Hash PGN: review ulang game yang sama menggantikan, tidak menggandakan. */
  key: string
  playedAt: number
  color: Color
  result: 'win' | 'loss' | 'draw'
  opening: Opening | null
  accuracy: number | null
  phases: Record<Phase, PhaseStat>
  /** Jumlah kesalahan pemain per jenis di game ini. Tidak ada = belum diklasifikasi (bukan nol). */
  cats?: Partial<Record<Kind, number>>
  /** Langkah buku (SAN) sebelum langkah pemain yang pertama keluar teori; ply = san.length + 1. */
  exit: { ply: number; san: string[] } | null
}

export const DIGEST_KEY = 'le-chess:digests:v1'
const ERRORS = new Set(['mistake', 'blunder', 'miss'])

export function hashKey(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return `${(h >>> 0).toString(36)}-${s.length}`
}

const sideOfPly = (ply: number): Color => (ply % 2 === 1 ? 'w' : 'b')

export function makeDigest(g: SavedGame, usernames: string[]): Digest | null {
  const color = sideOf(g.summary.white, g.summary.black, usernames)
  if (!color) return null
  const r = g.summary.result
  const result =
    r === '1/2-1/2' ? 'draw' : r === '1-0' ? (color === 'w' ? 'win' : 'loss') : r === '0-1' ? (color === 'b' ? 'win' : 'loss') : null
  if (!result) return null // game belum selesai: hasilnya tidak diketahui

  const { moves, fens, leftTheoryPly } = g.result
  const phases: Record<Phase, PhaseStat> = {
    opening: { moves: 0, errors: 0 },
    middle: { moves: 0, errors: 0 },
    end: { moves: 0, errors: 0 },
  }
  const cats: Partial<Record<Kind, number>> = {}
  for (const m of moves) {
    if (sideOfPly(m.ply) !== color) continue
    const fen = fens[m.ply - 1]
    if (!fen) continue
    const s = phases[phaseOf(fen, m.ply)]
    s.moves++
    if (ERRORS.has(m.label)) {
      s.errors++
      const k = kindOfMove(g.result, m)
      cats[k] = (cats[k] ?? 0) + 1
    }
  }

  const exit =
    leftTheoryPly !== null && leftTheoryPly <= PROGRESS.exitMaxPly && sideOfPly(leftTheoryPly) === color
      ? { ply: leftTheoryPly, san: moves.slice(0, leftTheoryPly - 1).map((m) => m.san) }
      : null

  return {
    key: hashKey(g.pgn),
    playedAt: g.savedAt,
    color,
    result,
    opening: g.result.opening,
    accuracy: color === 'w' ? g.result.accuracy.white : g.result.accuracy.black,
    phases,
    cats,
    exit,
  }
}

const isCats = (c: unknown): boolean =>
  c === undefined ||
  (!!c && typeof c === 'object' && Object.entries(c).every(([k, v]) => (KINDS as readonly string[]).includes(k) && typeof v === 'number'))

export const isDigest = (d: unknown): d is Digest => {
  const x = d as Digest | null
  return (
    !!x && typeof x.key === 'string' && typeof x.playedAt === 'number' && (x.color === 'w' || x.color === 'b') &&
    (x.result === 'win' || x.result === 'loss' || x.result === 'draw') && !!x.phases &&
    PHASES.every((p) => typeof x.phases[p]?.moves === 'number' && typeof x.phases[p]?.errors === 'number') && isCats(x.cats)
  )
}

export function loadDigests(kv: Pick<Storage, 'getItem'>): Digest[] {
  try {
    const data = JSON.parse(kv.getItem(DIGEST_KEY) ?? 'null')
    return data?.version === 1 && Array.isArray(data.items) ? data.items.filter(isDigest) : []
  } catch {
    return []
  }
}

export function writeDigests(kv: Pick<Storage, 'setItem'>, items: Digest[]): boolean {
  try {
    kv.setItem(DIGEST_KEY, JSON.stringify({ version: 1, items: items.slice(0, PROGRESS.maxDigests) }))
    return true
  } catch {
    return false
  }
}

/** Terbaru di depan; kunci yang sama menggantikan yang lama. */
export const saveDigest = (kv: KV, d: Digest): boolean =>
  writeDigests(kv, [d, ...loadDigests(kv).filter((x) => x.key !== d.key)])

/** Mengisi `cats` digest lama dari game penuh yang masih tersimpan (dicocokkan lewat kunci PGN). Array yang sama bila tak ada perubahan. */
export function fillCats(ds: Digest[], games: SavedGame[], usernames: string[]): Digest[] {
  const byKey = new Map(games.map((g) => [hashKey(g.pgn), g]))
  let changed = false
  const out = ds.map((d) => {
    if (d.cats) return d
    const g = byKey.get(d.key)
    const cats = g ? makeDigest(g, usernames)?.cats : undefined
    if (!cats) return d
    changed = true
    return { ...d, cats }
  })
  return changed ? out : ds
}

/**
 * Pemakaian pertama: isi dari game yang masih tersimpan. Tidak menulis bila belum ada yang cocok, supaya dicoba lagi nanti.
 * Bila kunci sudah ada: lengkapi `cats` digest lama.
 */
export function ensureDigests(kv: KV, games: SavedGame[], usernames: string[]): void {
  let exists: boolean
  try {
    exists = kv.getItem(DIGEST_KEY) !== null
  } catch {
    return
  }
  if (exists) {
    const ds = loadDigests(kv)
    const filled = fillCats(ds, games, usernames)
    if (filled !== ds) writeDigests(kv, filled)
    return
  }
  const items = games.map((g) => makeDigest(g, usernames)).filter((d): d is Digest => d !== null)
  if (items.length) writeDigests(kv, items)
}
