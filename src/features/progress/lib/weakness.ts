import { familyOf, tokens, type EcoLine } from '@/features/opening-trainer'
import { KINDS, type Kind } from '@/features/game-review'
import { PHASES, type Phase } from '@/shared/lib/phase'
import type { Color } from '@/shared/types/chess'
import { PROGRESS } from './config'
import type { Digest } from './digest'

export type KindTrend = { recent: number; before: number }
export type KindStat = { kind: Kind; count: number; rate: number; trend: KindTrend | null }

export type Weakness =
  | { kind: 'phase'; phase: Phase; rate: number; baseline: number; moves: number; impact: number }
  | { kind: 'mistake'; mistake: Kind; rate: number; baseline: number; count: number; trend: KindTrend | null; impact: number }
  | {
      kind: 'opening'; family: string; color: Color; games: number; score: number
      /** Ply tempat pemain keluar teori (paling sering); null bila tak tercatat. */
      exitPly: number | null; exitSan: string[]; impact: number
    }

export type Report = {
  games: number
  accuracy: number | null
  /** Selisih rata-rata akurasi 10 game terakhir dengan 10 sebelumnya; null bila kurang dari 20 game. */
  trend: number | null
  /** Berapa game lagi sampai laporan bermakna (0 = sudah cukup). */
  need: number
  weaknesses: Weakness[]
  /** Berapa digest berkategori lagi sampai analisis kategori bermakna (0 = cukup). */
  kindNeed: number
  /** Semua kategori beserta jumlah dan tingkatnya; kosong sampai `kindNeed` = 0. */
  kinds: KindStat[]
  /** Kategori yang tadinya lemah dan kini membaik (bukan lagi kelemahan). */
  improved: KindStat[]
}

const SCORE = { win: 1, draw: 0.5, loss: 0 } as const
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const rateOf = (errors: number, moves: number) => (moves > 0 ? errors / moves : 0)
const total = (ds: Digest[], p: Phase) => ({
  moves: sum(ds.map((d) => d.phases[p].moves)),
  errors: sum(ds.map((d) => d.phases[p].errors)),
})
const meanAccuracy = (ds: Digest[]): number | null => {
  const xs = ds.map((d) => d.accuracy).filter((a): a is number => a !== null)
  return xs.length ? sum(xs) / xs.length : null
}

const KIND_COUNT = KINDS.filter((k) => k !== 'posisi')
const movesOf = (ds: Digest[]) => sum(ds.map((d) => sum(PHASES.map((p) => d.phases[p].moves))))
const countOf = (ds: Digest[], k: Kind) => sum(ds.map((d) => d.cats?.[k] ?? 0))
const kindRate = (ds: Digest[], k: Kind) => rateOf(countOf(ds, k), movesOf(ds))
/** Rata-rata tingkat per kategori, tanpa 'posisi'. */
const kindBaseline = (ds: Digest[]) => {
  const m = movesOf(ds)
  return m > 0 ? sum(KIND_COUNT.map((k) => countOf(ds, k))) / (KIND_COUNT.length * m) : 0
}
const isWeakKind = (ds: Digest[], k: Kind): boolean => {
  if (k === 'posisi') return false
  const base = kindBaseline(ds)
  const rate = kindRate(ds, k)
  return base > 0 && rate > base && rate >= PROGRESS.ratio * base && countOf(ds, k) >= PROGRESS.minKindCount
}

export function buildReport(digests: Digest[]): Report {
  const games = digests.length
  const w = PROGRESS.trendWindow
  const byNew = [...digests].sort((a, b) => b.playedAt - a.playedAt)
  const recent = games >= 2 * w ? meanAccuracy(byNew.slice(0, w)) : null
  const before = games >= 2 * w ? meanAccuracy(byNew.slice(w, 2 * w)) : null
  const base = {
    games, accuracy: meanAccuracy(digests), trend: recent !== null && before !== null ? recent - before : null,
    kindNeed: 0, kinds: [] as KindStat[], improved: [] as KindStat[],
  }

  const need = Math.max(0, PROGRESS.minDigests - games)
  if (need > 0) return { ...base, need, weaknesses: [] }

  const out: Weakness[] = []

  // Fase lemah: tingkat kesalahan fase dibanding tingkat kesalahan keseluruhan.
  const all = PHASES.map((p) => total(digests, p))
  const baseline = rateOf(sum(all.map((t) => t.errors)), sum(all.map((t) => t.moves)))
  PHASES.forEach((phase, i) => {
    const { moves, errors } = all[i]
    const rate = rateOf(errors, moves)
    if (moves >= PROGRESS.minPhaseMoves && rate > baseline && rate >= PROGRESS.ratio * baseline) {
      out.push({ kind: 'phase', phase, rate, baseline, moves, impact: (rate - baseline) * moves })
    }
  })

  // Opening bermasalah: per keluarga dan sisi, karena Sicilian sebagai Putih dan Hitam beda cerita.
  const open = total(digests, 'opening')
  const openAvg = rateOf(open.errors, open.moves)
  const groups = new Map<string, { family: string; color: Color; ds: Digest[] }>()
  for (const d of digests) {
    if (!d.opening) continue
    const family = familyOf(d.opening.name)
    const g = groups.get(`${family}|${d.color}`) ?? { family, color: d.color, ds: [] }
    g.ds.push(d)
    groups.set(`${family}|${d.color}`, g)
  }
  for (const { family, color, ds } of groups.values()) {
    if (ds.length < PROGRESS.minOpeningGames) continue
    const score = sum(ds.map((d) => SCORE[d.result])) / ds.length
    const op = total(ds, 'opening')
    const rate = rateOf(op.errors, op.moves)
    const weak = score <= PROGRESS.maxOpeningScore || (rate > openAvg && rate >= PROGRESS.ratio * openAvg)
    if (!weak) continue

    const counts = new Map<string, { n: number; san: string[] }>()
    for (const d of ds) {
      if (!d.exit) continue
      const k = d.exit.san.join(' ')
      counts.set(k, { n: (counts.get(k)?.n ?? 0) + 1, san: d.exit.san })
    }
    const top = [...counts.values()].sort((a, b) => b.n - a.n)[0]
    out.push({
      kind: 'opening', family, color, games: ds.length, score,
      exitPly: top ? top.san.length + 1 : null, exitSan: top?.san ?? [],
      impact: Math.max(0, op.errors - openAvg * op.moves),
    })
  }

  // Kategori kesalahan: hanya digest yang sudah diklasifikasi (cats ada).
  const cd = digests.filter((d) => d.cats)
  const kindNeed = Math.max(0, PROGRESS.minKindDigests - cd.length)
  const kinds: KindStat[] = []
  const improved: KindStat[] = []
  if (kindNeed === 0) {
    const sorted = [...cd].sort((a, b) => b.playedAt - a.playedAt)
    const win = cd.length >= 2 * w ? { recent: sorted.slice(0, w), before: sorted.slice(w, 2 * w) } : null
    const baseline = kindBaseline(cd)
    const allMoves = movesOf(cd)
    for (const kind of KINDS) {
      const trend = win ? { recent: kindRate(win.recent, kind), before: kindRate(win.before, kind) } : null
      const stat: KindStat = { kind, count: countOf(cd, kind), rate: kindRate(cd, kind), trend }
      kinds.push(stat)
      if (win && trend && isWeakKind(win.before, kind) && !isWeakKind(win.recent, kind) && trend.recent <= PROGRESS.improveRatio * trend.before) {
        improved.push(stat)
      } else if (isWeakKind(cd, kind)) {
        out.push({ kind: 'mistake', mistake: kind, rate: stat.rate, baseline, count: stat.count, trend, impact: (stat.rate - baseline) * allMoves })
      }
    }
  }

  return { ...base, need: 0, kindNeed, kinds, improved, weaknesses: out.sort((a, b) => b.impact - a.impact).slice(0, PROGRESS.maxItems) }
}

const plain = (s: string) => s.replace(/[+#]/g, '')

/** Jalur ECO terpendek yang diawali `san` (langkah buku) dan lebih panjang darinya, supaya ada langkah buku di titik keluar. */
export function findExitLine(lines: EcoLine[], san: string[]): EcoLine | null {
  if (!san.length) return null
  let best: EcoLine | null = null
  for (const l of lines) {
    if (l.plies <= san.length || (best && l.plies >= best.plies)) continue
    const t = tokens(l.pgn)
    if (san.every((s, i) => plain(s) === plain(t[i]))) best = l
  }
  return best
}
