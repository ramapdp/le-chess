import { Chess, type Color as C, type Square } from 'chess.js'
import type { AnalyzedMove, PositionEval } from '@/shared/types/chess'
import { hungPiece, mateFacts, play } from './explain'
import type { ReviewResult } from './review'
import { materialBalance } from './sacrifice'
import { type Msg } from '@/shared/i18n'

export const KINDS = ['mat', 'promosi', 'garpu', 'tusukan', 'serangan-ganda', 'menggantung', 'peluang-material', 'tukar-rugi', 'posisi'] as const
export type Kind = (typeof KINDS)[number]

export const KIND_LABEL: Record<Kind, Msg> = {
  mat: 'Mat',
  promosi: 'Promosi',
  garpu: 'Garpu',
  tusukan: 'Tusukan',
  'serangan-ganda': 'Serangan ganda',
  menggantung: 'Bidak menggantung',
  'peluang-material': 'Peluang material',
  'tukar-rugi': 'Tukar-menukar rugi',
  posisi: 'Posisi',
}

type Tactic = 'garpu' | 'tusukan' | 'serangan-ganda'

const V: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]]

const sq = (f: number, r: number) => `${'abcdefgh'[f]}${r + 1}` as Square
const other = (c: C): C => (c === 'w' ? 'b' : 'w')

/** Bidak lawan (>= 3 atau raja) yang diancam `side`: penyerangnya lebih murah, atau bidak itu tak terlindungi. Kunci = petak target. */
function threats(chess: Chess, side: C): Map<Square, Square[]> {
  const out = new Map<Square, Square[]>()
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color === side || V[p.type] < 3) continue
      const free = chess.attackers(p.square, p.color).length === 0
      const by = chess.attackers(p.square, side).filter((a) => {
        const t = chess.get(a)!.type
        return t !== 'k' && (p.type === 'k' || V[p.type] > V[t] || free)
      })
      if (by.length) out.set(p.square, by)
    }
  }
  return out
}

/** Bidak di `to` tidak bisa langsung ditangkap murah. */
function safe(chess: Chess, to: Square, side: C): boolean {
  const mover = chess.get(to)!
  const att = chess.attackers(to, other(side))
  if (att.some((a) => V[chess.get(a)!.type] < V[mover.type])) return false
  return att.length === 0 || chess.attackers(to, side).length > 0
}

/** Bidak jarak jauh di `to` menyerang A, dan di belakang A pada garis yang sama ada B (A lebih mahal dari B, B >= 3). */
function skewer(chess: Chess, to: Square, side: C): boolean {
  const t = chess.get(to)!.type
  const dirs = t === 'b' ? DIAG : t === 'r' ? ORTH : t === 'q' ? [...DIAG, ...ORTH] : []
  const f0 = to.charCodeAt(0) - 97
  const r0 = Number(to[1]) - 1
  for (const [df, dr] of dirs) {
    const seen: { type: string; color: C; at: Square }[] = []
    for (let f = f0 + df, r = r0 + dr; f >= 0 && f < 8 && r >= 0 && r < 8 && seen.length < 2; f += df, r += dr) {
      const at = sq(f, r)
      const p = chess.get(at)
      if (p) seen.push({ ...p, at })
    }
    const [a, b] = seen
    if (a && b && a.color !== side && b.color !== side && V[a.type] > V[b.type] && V[b.type] >= 3 &&
        (V[b.type] >= V[t] || chess.attackers(b.at, b.color).length === 0)) return true
  }
  return false
}

/** Pola taktik yang tercipta oleh langkah `uci` dari `fen`; null bila tak ada atau langkah tak sah. */
function tacticAt(fen: string, uci: string | undefined): Tactic | null {
  if (!uci) return null
  try {
    const chess = new Chess(fen)
    const side = chess.turn()
    const was = threats(chess, side)
    const m = chess.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] })
    if (m.piece === 'k' || m.piece === 'p') return null
    const now = threats(chess, side)
    const ok = safe(chess, m.to, side)
    if (ok && [...now.values()].filter((by) => by.includes(m.to)).length >= 2) return 'garpu'
    if (ok && skewer(chess, m.to, side)) return 'tusukan'
    const fresh = [...now].filter(([s]) => !was.has(s))
    if (fresh.length >= 2 && new Set(fresh.flatMap(([, by]) => by)).size >= 2) return 'serangan-ganda'
  } catch { /* langkah atau FEN tidak valid */ }
  return null
}

/** Neraca material pemain `color` setelah `uci` dimainkan berurutan dari `fen`. */
function balanceAfter(fen: string, uci: string[], color: C): number {
  const c = new Chess(fen)
  for (const u of uci) play(c, u)
  return materialBalance(c.fen(), color)
}

/**
 * Jenis kesalahan satu langkah (mistake/blunder/miss), dicek berurutan; yang pertama cocok menang.
 * `before`/`after` = evaluasi posisi sebelum/sesudah langkah.
 * ponytail: taktik hanya dicari pada langkah pertama garis lawan (yang diizinkan) dan langkah terbaikmu (yang terlewat);
 * taktik lebih dalam jatuh ke kategori material atau 'posisi'. Upgrade: telusuri 3 ply.
 */
export function classifyMistake(move: AnalyzedMove, before: PositionEval, after: PositionEval, fenBefore: string): Kind {
  const color: C = move.ply % 2 === 1 ? 'w' : 'b'
  try {
    const { mateBefore, mateAfter } = mateFacts(move.ply, before, after)
    if ((mateBefore > 0 && mateAfter <= 0) || mateAfter < 0) return 'mat'
    if (move.uci !== move.best && move.best.length === 5) return 'promosi'

    const found = [tacticAt(after.fen, after.lines[0].pv[0]), move.uci !== move.best ? tacticAt(fenBefore, move.best) : null]
    for (const t of ['garpu', 'tusukan', 'serangan-ganda'] as const) if (found.includes(t)) return t

    if (hungPiece(after, fenBefore, color)) return 'menggantung'

    const bestLine = before.lines[0].pv[0] === move.best ? before.lines[0].pv.slice(0, 2) : [move.best]
    if (move.uci !== move.best && balanceAfter(fenBefore, bestLine, color) - materialBalance(fenBefore, color) >= 2) return 'peluang-material'

    // 4 ply (berakhir di langkahmu) supaya tukar-menukar seimbang tidak terhitung rugi.
    const line = after.lines[0].pv.slice(0, 4)
    if (line.length >= 2 && materialBalance(fenBefore, color) - balanceAfter(after.fen, line.slice(0, line.length - (line.length % 2)), color) >= 2) return 'tukar-rugi'
  } catch { /* garis atau FEN tidak valid */ }
  return 'posisi'
}

/** Jenis kesalahan `move` dari hasil review; 'posisi' bila posisi atau evaluasinya tidak tersimpan. */
export function kindOfMove(r: Pick<ReviewResult, 'fens' | 'evals'>, move: AnalyzedMove): Kind {
  const fen = r.fens[move.ply - 1]
  const before = r.evals[move.ply - 1]
  const after = r.evals[move.ply]
  return fen && before && after ? classifyMistake(move, before, after, fen) : 'posisi'
}
