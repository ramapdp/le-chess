import { Chess, type Move, type Square } from 'chess.js'
import type { AnalyzedMove, Color, MoveLabel, PositionEval } from '@/shared/types/chess'
import { formatEval } from './labelMeta'
import type { ReviewResult } from './review'
import { materialBalance } from './sacrifice'
import { tr, trAny, type Msg } from '@/shared/i18n'

const BAD: MoveLabel[] = ['inaccuracy', 'mistake', 'miss', 'blunder']
const NAME: Record<string, Msg> = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'ratu' }
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

const OPENING: Partial<Record<MoveLabel, Msg>> = {
  book: 'Langkah teori pembukaan.',
  brilliant: 'Brilliant: pengorbanan material yang tetap membuat posisimu unggul.',
  great: 'Great: langkah terbaik, dan alternatifnya jauh lebih buruk.',
  best: 'Langkah terbaik menurut engine.',
  excellent: 'Hampir setara langkah terbaik.',
  good: 'Langkah wajar, ada yang sedikit lebih kuat.',
  inaccuracy: 'Kurang akurat: peluangmu turun sedikit.',
  mistake: 'Kesalahan: peluangmu turun cukup banyak.',
  miss: 'Miss: peluang menang yang ada tidak dimanfaatkan.',
  blunder: 'Blunder: peluangmu turun drastis.',
}

export function play(chess: Chess, uci: string) {
  return chess.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] })
}

/** Skor mat dari sudut pandang pemain yang melangkah (positif = pemain memberi mat). 0 bila tak ada mat. */
export function mateFacts(ply: number, before: PositionEval, after: PositionEval) {
  const sign = ply % 2 === 1 ? 1 : -1
  const b = before.lines[0].eval
  const a = after.lines[0].eval
  return { mateBefore: 'mate' in b ? b.mate * sign : 0, mateAfter: 'mate' in a ? a.mate * sign : 0 }
}

/** Dua ply pertama garis utama setelah langkah: lawan menangkap bidak dan neraca material pemain turun >= 2. Melempar bila garis tak sah. */
export function hungPiece(after: PositionEval, fenBefore: string, color: Color): Move | null {
  const reply = after.lines[0].pv.slice(0, 2)
  const c = new Chess(after.fen)
  const first = reply.length ? play(c, reply[0]) : null
  if (first?.captured && reply[1]) play(c, reply[1])
  const drop = materialBalance(fenBefore, color) - materialBalance(c.fen(), color)
  return first?.captured && drop >= 2 ? first : null
}

/**
 * Kalimat penjelasan satu langkah dari data engine yang sudah ada (tanpa LLM).
 * `before` = evaluasi posisi sebelum langkah, `after` = sesudahnya; `fenBefore` = posisi sebelum langkah.
 * ponytail: "menggantung" hanya melihat 2 ply pertama garis utama; add bila perlu deteksi taktik lain (garpu, tusukan).
 */
export function explainMove(move: AnalyzedMove, fenBefore: string, before: PositionEval, after: PositionEval): string {
  const opening = OPENING[move.label]
  const out: string[] = [opening ? tr(opening) : '']
  if (move.label === 'book') return out[0]
  const color = move.ply % 2 === 1 ? 'w' : 'b'
  const { mateBefore, mateAfter } = mateFacts(move.ply, before, after)
  const b = before.lines[0].eval
  const a = after.lines[0].eval
  const bad = BAD.includes(move.label)

  if (mateBefore > 0 && mateAfter <= 0) out.push(tr('Melewatkan mat dalam {n}.', { n: mateBefore }))
  else if (mateAfter < 0) out.push(tr('Memberi lawan mat dalam {n}.', { n: -mateAfter }))
  else if (mateAfter > 0) out.push(tr('Mengarah ke mat dalam {n}.', { n: mateAfter }))

  if (bad) {
    try {
      const hung = hungPiece(after, fenBefore, color)
      if (hung) out.push(tr('Meninggalkan {piece} di {sq} tanpa perlindungan memadai: lawan menangkapnya dengan {san}.', { piece: tr(NAME[hung.captured!]), sq: hung.to, san: hung.san }))

      const best = play(new Chess(fenBefore), move.best)
      if (move.uci !== move.best && best.captured && VALUE[best.captured] >= 3) {
        out.push(tr('Melewatkan tangkapan {piece} dengan {san}.', { piece: tr(NAME[best.captured]), san: best.san }))
      } else if (move.uci !== move.best) {
        out.push(tr('Lebih baik: {san}.', { san: best.san }))
      }
    } catch { /* garis atau FEN tidak valid: lewati fakta taktis */ }
    out.push(tr('Evaluasi {a} → {b}.', { a: formatEval(b), b: formatEval(a) }))
  }
  return out.join(' ')
}

const TEMPLATES: Msg[] = [
  ...Object.values(OPENING),
  'Melewatkan mat dalam {n}.', 'Memberi lawan mat dalam {n}.', 'Mengarah ke mat dalam {n}.',
  'Meninggalkan {piece} di {sq} tanpa perlindungan memadai: lawan menangkapnya dengan {san}.',
  'Melewatkan tangkapan {piece} dengan {san}.', 'Lebih baik: {san}.', 'Evaluasi {a} → {b}.',
]
const PATTERNS = TEMPLATES.map((key) => {
  const parts = key.split(/\{(\w+)\}/) // genap: teks tetap, ganjil: nama parameter
  const source = parts.map((p, i) => (i % 2 ? '(.+?)' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')
  return { key, names: parts.filter((_, i) => i % 2), re: new RegExp(`^${source}(?= |$)`) }
})

/** Menerjemahkan penjelasan tersimpan (selalu Indonesia) ke bahasa aktif; kalimat yang tak dikenal dibiarkan utuh. */
export function retranslate(text: string): string {
  const out: string[] = []
  let rest = text
  while (rest) {
    const hit = PATTERNS.map((p) => ({ ...p, m: p.re.exec(rest) })).find((p) => p.m)
    if (!hit?.m) return text
    const { m, key, names } = hit
    out.push(tr(key, Object.fromEntries(names.map((n, i) => [n, trAny(m[i + 1])]))))
    rest = rest.slice(m[0].length).trimStart()
  }
  return out.join(' ')
}

/** Penjelasan `move` dari hasil review; undefined bila posisi atau evaluasinya tidak tersimpan. */
export function explainOfMove(r: Pick<ReviewResult, 'fens' | 'evals'>, move: AnalyzedMove): string | undefined {
  const fen = r.fens[move.ply - 1]
  const before = r.evals[move.ply - 1]
  const after = r.evals[move.ply]
  if (!fen || !before || !after) return undefined
  try {
    return explainMove(move, fen, before, after)
  } catch {
    return undefined
  }
}
