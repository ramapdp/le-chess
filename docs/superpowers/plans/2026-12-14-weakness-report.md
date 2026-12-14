# Laporan Kelemahan, Titik Keluar Teori, dan Leitner Puzzle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman `/laporan` menampilkan hingga 5 kelemahan pemain dari game-nya sendiri, tiap kelemahan punya tombol ke latihan yang relevan, dan puzzle kesalahan sendiri dijadwalkan ulang dengan kotak Leitner.

**Architecture:** Fitur baru `src/features/progress` (digest per game, identitas dari username, agregasi kelemahan, halaman laporan, cadangan JSON). Leitner hidup di `puzzles/lib`. Titik keluar teori dilatih dengan memotong jalur ECO (`slice(0, stopAt)`), `trainer.ts` tidak berubah. Alur dependensi satu arah: `game-review` ← `puzzles` ← `progress`, plus `shared/lib/phase.ts`; `game-review` tidak mengimpor fitur lain (hook menerima callback `onSaved`).

**Tech Stack:** React 19, TypeScript, TanStack Router/Start, chess.js, Vitest, CSS tema yang ada (hanya satu perubahan CSS: kolom dock).

Spec: `docs/superpowers/specs/2026-12-14-weakness-report-design.md`.

## Global Constraints

- Tanpa backend; semua data di localStorage lewat antarmuka `Pick<Storage, 'getItem' | 'setItem'>` (pola `history.ts`). Gagal baca/tulis diabaikan diam-diam; review tidak boleh gagal karenanya.
- Kunci baru: `le-chess:digests:v1` (`{version: 1, items}`, maks 200) dan `le-chess:leitner:v1` (`{version: 1, items}`, maks 300).
- Identitas: `le-chess:lichess-user` dan `le-chess:chesscom-user`, dicocokkan dengan nama Putih/Hitam tanpa membedakan huruf besar-kecil. Tidak cocok = game tidak dihitung.
- Fase: pembukaan = ply ≤ 24; akhir = material non-pion gabungan ≤ 13 (N/B=3, R=5, Q=9); sisanya menengah.
- Ambang laporan: ≥ 5 digest untuk klaim apa pun; fase ≥ 40 langkah dan tingkat ≥ 1,5× rata-rata; opening ≥ 3 game dan (skor ≤ 40% atau tingkat kesalahan pembukaan ≥ 1,5× rata-rata); maks 5 temuan.
- Interval Leitner (hari) per level 0–4: `[0, 1, 3, 7, 14]`. Bersih naik satu level (level 4 tetap); salah, petunjuk, atau solusi dilihat → level 0.
- Tes hanya untuk `lib/` (vitest, `src/**/*.test.ts`), tanpa tes komponen. Teks UI berbahasa Indonesia; error memakai `role="alert"` dan kelas `error`. Tidak ada CSS baru selain kolom dock.
- Perintah verifikasi: `npx vitest run <path>` dan `npm run typecheck`.

## File Structure

- Create `src/shared/lib/phase.ts` (+ `phase.test.ts`): `Phase`, `PHASES`, `PHASE_LABEL`, `phaseOf`.
- Create `src/features/progress/lib/config.ts`: ambang `PROGRESS`.
- Create `src/features/progress/lib/identity.ts`: `sideOf`, `loadUsernames`.
- Create `src/features/progress/lib/digest.ts` (+ test): tipe `Digest`, `makeDigest`, simpan/baca/seed.
- Create `src/features/progress/lib/weakness.ts` (+ test): `buildReport`, `findExitLine`.
- Create `src/features/progress/lib/record.ts` (+ test): `recordGame` (digest + Leitner saat game disimpan).
- Create `src/features/progress/lib/backup.ts` (+ test): `exportBackup`, `importBackup`.
- Create `src/features/progress/components/Laporan.tsx`, `src/features/progress/index.ts`, `src/routes/laporan.tsx`.
- Create `src/features/puzzles/lib/leitner.ts` (+ test).
- Modify `src/features/puzzles/components/OwnMistakes.tsx`, `Puzzles.tsx`, `index.ts`; `src/routes/puzzle.tsx`.
- Modify `src/features/game-review`: `lib/importTypes.ts` (`USER_KEYS`), `components/GameImport.tsx`, `hooks/useGameReview.ts`, `components/ReviewWorkbench.tsx`, `index.ts`; `src/routes/review.tsx`.
- Modify `src/features/opening-trainer`: `lib/lines.ts` (ekspor `tokens`), `index.ts`, `components/OpeningTrainer.tsx`, `components/TrainingSession.tsx`; `src/routes/latihan.tsx`.
- Modify `src/shared/components/SiteHeader.tsx`, `src/styles/theme.css` (dock 5 kolom), `src/routeTree.gen.ts` (dibangkitkan).

Deviasi kecil dari spec (spec diperbarui di Task 9): konstanta fase berada di `shared/lib/phase.ts` (dipakai `puzzles` dan `progress` tanpa dependensi melingkar); `exit.san` berisi langkah buku **sebelum** langkah keluar; kelompok opening per keluarga **dan sisi**; game dengan hasil `*` tidak dihitung.

---

### Task 1: Fase permainan (`phaseOf`)

**Files:**
- Create: `src/shared/lib/phase.ts`
- Test: `src/shared/lib/phase.test.ts`

**Interfaces:**
- Produces: `type Phase = 'opening' | 'middle' | 'end'`; `PHASES: readonly Phase[]`; `PHASE_LABEL: Record<Phase, string>`; `phaseOf(fen: string, ply: number): Phase` (`ply` = nomor ply 1-based dari langkah yang dimainkan dari `fen`).

- [ ] **Step 1: Write the failing test**

```ts
// src/shared/lib/phase.test.ts
import { expect, test } from 'vitest'
import { nonPawnMaterial, phaseOf } from './phase'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const ENDING = '8/5k2/8/8/8/2K5/4R3/8 w - - 0 1' // satu benteng
const MIDDLE = 'r2q1rk1/pp3ppp/8/8/8/8/PP3PPP/R2Q1RK1 w - - 0 1' // 2R+Q per sisi

test('material non-pion dihitung dari FEN', () => {
  expect(nonPawnMaterial(START)).toBe(62)
  expect(nonPawnMaterial(ENDING)).toBe(5)
})

test('ply <= 24 selalu pembukaan, bahkan bila materialnya sedikit', () => {
  expect(phaseOf(START, 1)).toBe('opening')
  expect(phaseOf(ENDING, 24)).toBe('opening')
})

test('setelah ply 24: material tinggi = menengah, <= 13 = akhir', () => {
  expect(phaseOf(MIDDLE, 25)).toBe('middle')
  expect(phaseOf(ENDING, 25)).toBe('end')
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/shared/lib/phase.test.ts`
Expected: FAIL (module `./phase` tidak ditemukan).

- [ ] **Step 3: Write minimal implementation**

```ts
// src/shared/lib/phase.ts
export type Phase = 'opening' | 'middle' | 'end'
export const PHASES: readonly Phase[] = ['opening', 'middle', 'end']
export const PHASE_LABEL: Record<Phase, string> = {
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/shared/lib/phase.test.ts`
Expected: PASS (3 tes).

- [ ] **Step 5: Commit**

```bash
git add src/shared/lib/phase.ts src/shared/lib/phase.test.ts
git commit -m "feat: add game phase classification"
```

---

### Task 2: Identitas dan digest per game

**Files:**
- Modify: `src/features/game-review/lib/importTypes.ts` (tambah `USER_KEYS`)
- Modify: `src/features/game-review/components/GameImport.tsx:5,12-13` (pakai `USER_KEYS`)
- Modify: `src/features/game-review/index.ts` (ekspor `USER_KEYS`)
- Create: `src/features/progress/lib/config.ts`, `src/features/progress/lib/identity.ts`, `src/features/progress/lib/digest.ts`
- Test: `src/features/progress/lib/digest.test.ts`

**Interfaces:**
- Consumes: `phaseOf`, `PHASES`, `Phase` (Task 1); `SavedGame` dari `@/features/game-review`.
- Produces:
  - `USER_KEYS: { lichess: string; chesscom: string }`
  - `PROGRESS` (konstanta ambang, dipakai Task 4)
  - `sideOf(white: string, black: string, usernames: string[]): Color | null`
  - `loadUsernames(kv: Pick<Storage,'getItem'>): string[]`
  - `type Digest = { key: string; playedAt: number; color: Color; result: 'win'|'loss'|'draw'; opening: Opening | null; accuracy: number | null; phases: Record<Phase, { moves: number; errors: number }>; exit: { ply: number; san: string[] } | null }`
  - `makeDigest(g: SavedGame, usernames: string[]): Digest | null`
  - `isDigest(x: unknown): x is Digest`, `loadDigests(kv): Digest[]`, `writeDigests(kv, items): boolean`, `saveDigest(kv, d): boolean`, `ensureDigests(kv, games: SavedGame[], usernames: string[]): void`, `DIGEST_KEY`

- [ ] **Step 1: Share the username keys (refactor, tanpa perubahan perilaku)**

Tambahkan di akhir `src/features/game-review/lib/importTypes.ts`:

```ts
/** Kunci localStorage username terakhir per sumber; dipakai juga untuk mengenali sisi pemain di laporan. */
export const USER_KEYS = { lichess: 'le-chess:lichess-user', chesscom: 'le-chess:chesscom-user' } as const
```

Di `src/features/game-review/components/GameImport.tsx`:

```ts
// baris 5
import { ImportError, USER_KEYS, type ImportedGame, type ImportErrorCode } from '../lib/importTypes'
// baris 12-13
  lichess: { label: 'Lichess', userKey: USER_KEYS.lichess, fetch: fetchLichess },
  chesscom: { label: 'Chess.com', userKey: USER_KEYS.chesscom, fetch: fetchChesscom },
```

Di `src/features/game-review/index.ts` tambahkan baris:

```ts
export { USER_KEYS } from './lib/importTypes'
```

Run: `npm run typecheck && npx vitest run src/features/game-review`
Expected: lulus tanpa perubahan hasil.

- [ ] **Step 2: Write the failing test**

```ts
// src/features/progress/lib/digest.test.ts
import { describe, expect, it } from 'vitest'
import type { SavedGame } from '@/features/game-review'
import { DIGEST_KEY, ensureDigests, loadDigests, makeDigest, saveDigest, type Digest } from './digest'
import { sideOf } from './identity'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const ENDING = '8/5k2/8/8/8/2K5/4R3/8 w - - 0 1'
const mv = (ply: number, label: string) => ({ ply, san: `m${ply}`, uci: 'a2a3', best: 'a2a3', eval: { cp: 0 }, label })
const run = (n: number) => Array.from({ length: n }, (_, i) => mv(i + 1, 'good'))

type Opts = { white?: string; black?: string; result?: string; moves: ReturnType<typeof mv>[]; left?: number | null; endFrom?: number }
function sg(o: Opts, pgn = 'p'): SavedGame {
  const n = Math.max(...o.moves.map((m) => m.ply))
  const fens = Array.from({ length: n }, (_, i) => (o.endFrom !== undefined && i + 1 >= o.endFrom ? ENDING : START))
  const opening = { eco: 'B20', name: 'Sicilian Defense' }
  return {
    id: 'g', savedAt: 123, pgn, depth: 14,
    summary: { white: o.white ?? 'Me', black: o.black ?? 'Opp', result: o.result ?? '1-0', accuracy: { white: 80, black: 60 }, opening },
    result: { fens, evals: [], moves: o.moves, accuracy: { white: 80, black: 60 }, opening, leftTheoryPly: o.left ?? null },
  } as unknown as SavedGame
}

describe('sideOf', () => {
  it('mencocokkan tanpa membedakan huruf besar-kecil, null bila tidak ada', () => {
    expect(sideOf('Magnus', 'Hikaru', ['hikaru'])).toBe('b')
    expect(sideOf(' MAGNUS ', 'Hikaru', ['magnus'])).toBe('w')
    expect(sideOf('A', 'B', ['c'])).toBeNull()
    expect(sideOf('A', 'B', [])).toBeNull()
  })
})

describe('makeDigest', () => {
  it('null bila username tidak cocok', () => {
    expect(makeDigest(sg({ moves: run(4) }), ['someone'])).toBeNull()
  })

  it('menghitung hanya langkah pemain, per fase; miss dihitung sebagai kesalahan', () => {
    const g = sg({
      moves: [mv(1, 'blunder'), mv(2, 'blunder'), mv(3, 'good'), mv(25, 'mistake'), mv(41, 'miss')],
      endFrom: 41,
    })
    const d = makeDigest(g, ['me'])!
    expect(d.phases).toEqual({
      opening: { moves: 2, errors: 1 },
      middle: { moves: 1, errors: 1 },
      end: { moves: 1, errors: 1 },
    })
    expect(d).toMatchObject({ color: 'w', accuracy: 80, playedAt: 123, opening: { eco: 'B20', name: 'Sicilian Defense' } })
  })

  it('hasil dilihat dari sisi pemain; hasil belum selesai tidak dihitung', () => {
    expect(makeDigest(sg({ white: 'me', result: '0-1', moves: run(2) }), ['me'])!.result).toBe('loss')
    expect(makeDigest(sg({ white: 'Opp', black: 'me', result: '0-1', moves: run(2) }), ['me'])!.result).toBe('win')
    expect(makeDigest(sg({ white: 'me', result: '1/2-1/2', moves: run(2) }), ['me'])!.result).toBe('draw')
    expect(makeDigest(sg({ white: 'me', result: '*', moves: run(2) }), ['me'])).toBeNull()
  })

  it('exit hanya bila langkah pertama di luar teori adalah langkah pemain dan <= ply 16', () => {
    expect(makeDigest(sg({ moves: run(6), left: 5 }), ['me'])!.exit).toEqual({ ply: 5, san: ['m1', 'm2', 'm3', 'm4'] })
    expect(makeDigest(sg({ moves: run(6), left: 6 }), ['me'])!.exit).toBeNull() // langkah lawan
    expect(makeDigest(sg({ moves: run(18), left: 17 }), ['me'])!.exit).toBeNull() // terlalu dalam
    expect(makeDigest(sg({ moves: run(6), left: null }), ['me'])!.exit).toBeNull()
  })

  it('key sama untuk PGN sama, beda untuk PGN lain', () => {
    const a = makeDigest(sg({ moves: run(2) }, 'x'), ['me'])!
    expect(makeDigest(sg({ moves: run(2) }, 'x'), ['me'])!.key).toBe(a.key)
    expect(makeDigest(sg({ moves: run(2) }, 'y'), ['me'])!.key).not.toBe(a.key)
  })
})

describe('penyimpanan digest', () => {
  const d = (key: string, playedAt = 1): Digest => ({
    key, playedAt, color: 'w', result: 'win', opening: null, accuracy: null,
    phases: { opening: { moves: 1, errors: 0 }, middle: { moves: 0, errors: 0 }, end: { moves: 0, errors: 0 } }, exit: null,
  })

  it('terbaru di depan, kunci sama menggantikan, dibatasi 200', () => {
    const kv = mem()
    saveDigest(kv, d('a'))
    saveDigest(kv, d('b'))
    saveDigest(kv, d('a', 9))
    expect(loadDigests(kv).map((x) => x.key)).toEqual(['a', 'b'])
    for (let i = 0; i < 250; i++) saveDigest(kv, d(`k${i}`))
    expect(loadDigests(kv)).toHaveLength(200)
  })

  it('data rusak dibaca sebagai kosong', () => {
    const kv = mem()
    kv.setItem(DIGEST_KEY, '{oops')
    expect(loadDigests(kv)).toEqual([])
    kv.setItem(DIGEST_KEY, JSON.stringify({ version: 1, items: [{ key: 1 }, d('ok')] }))
    expect(loadDigests(kv).map((x) => x.key)).toEqual(['ok'])
  })

  it('ensureDigests mengisi dari game tersimpan hanya bila kunci belum ada', () => {
    const kv = mem()
    ensureDigests(kv, [sg({ moves: run(2) }, 'x')], ['me'])
    expect(loadDigests(kv)).toHaveLength(1)
    ensureDigests(kv, [sg({ moves: run(2) }, 'y')], ['me'])
    expect(loadDigests(kv)).toHaveLength(1)
  })

  it('ensureDigests tidak menulis kunci bila belum ada yang cocok (dicoba lagi nanti)', () => {
    const kv = mem()
    ensureDigests(kv, [sg({ moves: run(2) })], [])
    expect(kv.getItem(DIGEST_KEY)).toBeNull()
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/features/progress/lib/digest.test.ts`
Expected: FAIL (modul `./digest` dan `./identity` tidak ditemukan).

- [ ] **Step 4: Write minimal implementation**

```ts
// src/features/progress/lib/config.ts
/** Semua ambang laporan; ubah di sini, bukan di logika. */
export const PROGRESS = {
  maxDigests: 200,
  minDigests: 5,
  maxItems: 5,
  /** Tingkat kesalahan minimal x kali rata-rata agar dianggap lemah. */
  ratio: 1.5,
  minPhaseMoves: 40,
  minOpeningGames: 3,
  maxOpeningScore: 0.4,
  /** Titik keluar teori yang lebih dalam dari ini tidak dicatat. */
  exitMaxPly: 16,
  /** Tren akurasi: rata-rata N game terakhir dibanding N sebelumnya; butuh 2N game. */
  trendWindow: 10,
} as const
```

```ts
// src/features/progress/lib/identity.ts
import { USER_KEYS } from '@/features/game-review'
import type { Color } from '@/shared/types/chess'

const norm = (s: string) => s.trim().toLowerCase()

/** Sisi pemain di game ini, dicocokkan dari nama di PGN; null bila tidak ada yang cocok. */
export function sideOf(white: string, black: string, usernames: string[]): Color | null {
  const names = usernames.map(norm).filter(Boolean)
  if (names.includes(norm(white))) return 'w'
  if (names.includes(norm(black))) return 'b'
  return null
}

/** Username yang pernah dipakai untuk import (Lichess dan Chess.com). */
export function loadUsernames(kv: Pick<Storage, 'getItem'>): string[] {
  const out: string[] = []
  for (const key of Object.values(USER_KEYS)) {
    try {
      const v = kv.getItem(key)
      if (v) out.push(v)
    } catch {
      // penyimpanan tidak tersedia
    }
  }
  return out
}
```

```ts
// src/features/progress/lib/digest.ts
import type { SavedGame } from '@/features/game-review'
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
  for (const m of moves) {
    if (sideOfPly(m.ply) !== color) continue
    const fen = fens[m.ply - 1]
    if (!fen) continue
    const s = phases[phaseOf(fen, m.ply)]
    s.moves++
    if (ERRORS.has(m.label)) s.errors++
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
    exit,
  }
}

export const isDigest = (d: unknown): d is Digest => {
  const x = d as Digest | null
  return (
    !!x && typeof x.key === 'string' && typeof x.playedAt === 'number' && (x.color === 'w' || x.color === 'b') &&
    (x.result === 'win' || x.result === 'loss' || x.result === 'draw') && !!x.phases &&
    PHASES.every((p) => typeof x.phases[p]?.moves === 'number' && typeof x.phases[p]?.errors === 'number')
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

/** Pemakaian pertama: isi dari game yang masih tersimpan. Tidak menulis bila belum ada yang cocok, supaya dicoba lagi nanti. */
export function ensureDigests(kv: KV, games: SavedGame[], usernames: string[]): void {
  try {
    if (kv.getItem(DIGEST_KEY) !== null) return
  } catch {
    return
  }
  const items = games.map((g) => makeDigest(g, usernames)).filter((d): d is Digest => d !== null)
  if (items.length) writeDigests(kv, items)
}
```

- [ ] **Step 5: Run tests and typecheck**

Run: `npx vitest run src/features/progress/lib/digest.test.ts && npm run typecheck`
Expected: PASS semua tes; typecheck bersih.

- [ ] **Step 6: Commit**

```bash
git add src/features/game-review src/features/progress
git commit -m "feat: add per-game digest with player identity"
```

---

### Task 3: Kotak Leitner untuk puzzle

**Files:**
- Create: `src/features/puzzles/lib/leitner.ts`
- Modify: `src/features/puzzles/index.ts`
- Test: `src/features/puzzles/lib/leitner.test.ts`

**Interfaces:**
- Consumes: `Phase`, `phaseOf` (Task 1); `Puzzle`, `puzzlesFrom` dari `./puzzles`.
- Produces:
  - `type Card = { id: string; fen: string; line: string[]; color: Color; rating: number; san?: string; ply: number; level: 0|1|2|3|4; due: number }`
  - `DECK_KEY`, `MAX_CARDS = 300`, `DAY_MS`, `INTERVAL_DAYS`
  - `cardFrom(p: Puzzle, now: number): Card`, `toPuzzle(c: Card): Puzzle`
  - `mergeCards(deck: Card[], extra: Card[]): Card[]`, `addCards(deck: Card[], puzzles: Puzzle[], now: number): Card[]`
  - `grade(card: Card, clean: boolean, now: number): Card`
  - `dueCards(deck: Card[], now: number, phase?: Phase): Card[]`, `nextDue(deck: Card[], now: number): number | null`
  - `isCard`, `loadDeck(kv)`, `saveDeck(kv, deck): boolean`, `ensureDeck(kv, games: SavedGame[], now: number): void`

- [ ] **Step 1: Write the failing test**

```ts
// src/features/puzzles/lib/leitner.test.ts
import { describe, expect, it } from 'vitest'
import type { SavedGame } from '@/features/game-review'
import {
  addCards, DAY_MS, DECK_KEY, dueCards, ensureDeck, grade, loadDeck, MAX_CARDS, nextDue, saveDeck, type Card,
} from './leitner'
import type { Puzzle } from './puzzles'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const ENDING = '8/5k2/8/8/8/2K5/4R3/8 w - - 0 1'
const NOW = 1_000_000
const card = (over: Partial<Card> = {}): Card => ({
  id: 'c', fen: START, line: ['e2e4'], color: 'w', rating: 1200, ply: 3, level: 0, due: NOW, ...over,
})
const puzzle = (fen: string, id = fen): Puzzle => ({ id, fen, line: ['e2e4'], color: 'w', rating: 1200, source: 'game', ply: 3 })

describe('grade', () => {
  it('bersih naik satu level dengan jeda sesuai interval, level 4 tetap', () => {
    const a = grade(card({ level: 0 }), true, NOW)
    expect(a).toMatchObject({ level: 1, due: NOW + 1 * DAY_MS })
    expect(grade(a, true, NOW)).toMatchObject({ level: 2, due: NOW + 3 * DAY_MS })
    expect(grade(card({ level: 3 }), true, NOW)).toMatchObject({ level: 4, due: NOW + 14 * DAY_MS })
    expect(grade(card({ level: 4 }), true, NOW)).toMatchObject({ level: 4, due: NOW + 14 * DAY_MS })
  })
  it('tidak bersih kembali ke level 0 dan jatuh tempo sekarang', () => {
    expect(grade(card({ level: 3, due: NOW + 99 }), false, NOW)).toMatchObject({ level: 0, due: NOW })
  })
})

describe('dueCards / nextDue', () => {
  const deck = [
    card({ id: 'late', due: NOW - 10 }),
    card({ id: 'early', due: NOW - 99 }),
    card({ id: 'future', due: NOW + 5 * DAY_MS }),
    card({ id: 'endgame', fen: ENDING, ply: 40, due: NOW - 1 }),
  ]
  it('hanya yang jatuh tempo, paling lama dulu', () => {
    expect(dueCards(deck, NOW).map((c) => c.id)).toEqual(['early', 'late', 'endgame'])
  })
  it('bisa disaring per fase', () => {
    expect(dueCards(deck, NOW, 'end').map((c) => c.id)).toEqual(['endgame'])
    expect(dueCards(deck, NOW, 'opening').map((c) => c.id)).toEqual(['early', 'late'])
  })
  it('nextDue = jatuh tempo terdekat di masa depan, null bila tidak ada', () => {
    expect(nextDue(deck, NOW)).toBe(NOW + 5 * DAY_MS)
    expect(nextDue([card()], NOW)).toBeNull()
  })
})

describe('addCards', () => {
  it('dedupe lewat FEN dan kartu baru mulai di level 0, jatuh tempo sekarang', () => {
    const deck = addCards([card({ fen: 'A', id: 'a', level: 2 })], [puzzle('A', 'dup'), puzzle('B')], NOW)
    expect(deck.map((c) => c.fen)).toEqual(['A', 'B'])
    expect(deck[0].level).toBe(2)
    expect(deck[1]).toMatchObject({ level: 0, due: NOW, ply: 3 })
  })
  it('dibatasi 300; yang dibuang level tertinggi dengan jatuh tempo terjauh', () => {
    const many = Array.from({ length: MAX_CARDS }, (_, i) => card({ id: `m${i}`, fen: `m${i}`, level: 4, due: NOW + i }))
    const out = addCards(many, [puzzle('new')], NOW)
    expect(out).toHaveLength(MAX_CARDS)
    expect(out.some((c) => c.fen === 'new')).toBe(true)
    expect(out.some((c) => c.fen === `m${MAX_CARDS - 1}`)).toBe(false)
  })
})

describe('penyimpanan dek', () => {
  it('menyimpan dan membaca; data rusak dibaca kosong', () => {
    const kv = mem()
    expect(saveDeck(kv, [card()])).toBe(true)
    expect(loadDeck(kv)).toEqual([card()])
    kv.setItem(DECK_KEY, '{oops')
    expect(loadDeck(kv)).toEqual([])
    kv.setItem(DECK_KEY, JSON.stringify({ version: 1, items: [{ id: 1 }, card()] }))
    expect(loadDeck(kv)).toEqual([card()])
  })

  it('ensureDeck mengisi dari game tersimpan sekali saja', () => {
    const ev = { fen: START, lines: [{ eval: { cp: 0 }, pv: ['e2e4', 'e7e5', 'g1f3'] }] }
    const g = {
      id: 'g',
      result: { fens: [START], evals: [ev], moves: [{ ply: 1, san: 'a3', uci: 'a2a3', best: 'e2e4', label: 'blunder', eval: { cp: -300 } }] },
    } as unknown as SavedGame
    const kv = mem()
    ensureDeck(kv, [g], NOW)
    expect(loadDeck(kv)).toHaveLength(1)
    expect(loadDeck(kv)[0]).toMatchObject({ fen: START, ply: 1, level: 0, due: NOW })
    ensureDeck(kv, [], NOW)
    expect(loadDeck(kv)).toHaveLength(1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/puzzles/lib/leitner.test.ts`
Expected: FAIL (modul `./leitner` tidak ditemukan).

- [ ] **Step 3: Write minimal implementation**

```ts
// src/features/puzzles/lib/leitner.ts
import type { SavedGame } from '@/features/game-review'
import { phaseOf, type Phase } from '@/shared/lib/phase'
import type { Color } from '@/shared/types/chess'
import { puzzlesFrom, type Puzzle } from './puzzles'

type KV = Pick<Storage, 'getItem' | 'setItem'>

export const DECK_KEY = 'le-chess:leitner:v1'
export const MAX_CARDS = 300
export const DAY_MS = 86_400_000
/** Jeda (hari) sampai muncul lagi, per level. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 14] as const
export type Level = 0 | 1 | 2 | 3 | 4

/** Puzzle kesalahan sendiri + status jadwalnya. Menyalin FEN dan solusi: tetap ada setelah game asalnya terdorong keluar. */
export type Card = {
  id: string; fen: string; line: string[]; color: Color; rating: number; san?: string
  /** Ply langkah salah di game asal; dipakai untuk menentukan fase. */
  ply: number
  level: Level
  /** ms epoch; jatuh tempo bila <= sekarang. */
  due: number
}

export const cardFrom = (p: Puzzle, now: number): Card => ({
  id: p.id, fen: p.fen, line: p.line, color: p.color, rating: p.rating, san: p.san, ply: p.ply ?? 0, level: 0, due: now,
})

export const toPuzzle = (c: Card): Puzzle => ({
  id: c.id, fen: c.fen, line: c.line, color: c.color, rating: c.rating, san: c.san, ply: c.ply, source: 'game',
})

/** Menambah kartu yang FEN-nya belum ada; di atas batas, yang dibuang: level tertinggi lalu jatuh tempo terjauh. */
export function mergeCards(deck: Card[], extra: Card[]): Card[] {
  const seen = new Set(deck.map((c) => c.fen))
  const all = [...deck]
  for (const c of extra) {
    if (seen.has(c.fen)) continue
    seen.add(c.fen)
    all.push(c)
  }
  return all.length <= MAX_CARDS ? all : [...all].sort((a, b) => a.level - b.level || a.due - b.due).slice(0, MAX_CARDS)
}

export const addCards = (deck: Card[], puzzles: Puzzle[], now: number): Card[] =>
  mergeCards(deck, puzzles.map((p) => cardFrom(p, now)))

/** Bersih naik satu level (maks 4); selain itu kembali ke level 0 dan jatuh tempo sekarang. */
export function grade(card: Card, clean: boolean, now: number): Card {
  const level = (clean ? Math.min(4, card.level + 1) : 0) as Level
  return { ...card, level, due: now + INTERVAL_DAYS[level] * DAY_MS }
}

export function dueCards(deck: Card[], now: number, phase?: Phase): Card[] {
  return deck
    .filter((c) => c.due <= now && (!phase || phaseOf(c.fen, c.ply) === phase))
    .sort((a, b) => a.due - b.due)
}

/** Jatuh tempo terdekat di masa depan; null bila tidak ada. */
export function nextDue(deck: Card[], now: number): number | null {
  const future = deck.filter((c) => c.due > now).map((c) => c.due)
  return future.length ? Math.min(...future) : null
}

export const isCard = (c: unknown): c is Card => {
  const x = c as Card | null
  return (
    !!x && typeof x.id === 'string' && typeof x.fen === 'string' && Array.isArray(x.line) && typeof x.ply === 'number' &&
    typeof x.due === 'number' && [0, 1, 2, 3, 4].includes(x.level)
  )
}

export function loadDeck(kv: Pick<Storage, 'getItem'>): Card[] {
  try {
    const data = JSON.parse(kv.getItem(DECK_KEY) ?? 'null')
    return data?.version === 1 && Array.isArray(data.items) ? data.items.filter(isCard) : []
  } catch {
    return []
  }
}

export function saveDeck(kv: Pick<Storage, 'setItem'>, deck: Card[]): boolean {
  try {
    kv.setItem(DECK_KEY, JSON.stringify({ version: 1, items: deck }))
    return true
  } catch {
    return false
  }
}

/** Pemakaian pertama: isi dari game yang masih tersimpan. Tidak menulis bila belum ada puzzle, supaya dicoba lagi nanti. */
export function ensureDeck(kv: KV, games: SavedGame[], now: number): void {
  try {
    if (kv.getItem(DECK_KEY) !== null) return
  } catch {
    return
  }
  const deck = addCards([], puzzlesFrom(games), now)
  if (deck.length) saveDeck(kv, deck)
}
```

Perbarui `src/features/puzzles/index.ts`:

```ts
export { Puzzles } from './components/Puzzles'
export { addCards, DECK_KEY, ensureDeck, isCard, loadDeck, mergeCards, saveDeck } from './lib/leitner'
export type { Card } from './lib/leitner'
export { loadStats, puzzlesFrom, saveStats, START_STATS } from './lib/puzzles'
export type { Stats } from './lib/puzzles'
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/features/puzzles && npm run typecheck`
Expected: PASS (tes lama dan baru); typecheck bersih.

- [ ] **Step 5: Commit**

```bash
git add src/features/puzzles
git commit -m "feat: add Leitner scheduling for own-mistake puzzles"
```

---

### Task 4: Laporan kelemahan (`buildReport`, `findExitLine`)

**Files:**
- Modify: `src/features/opening-trainer/lib/lines.ts` (ekspor `tokens`)
- Modify: `src/features/opening-trainer/index.ts`
- Create: `src/features/progress/lib/weakness.ts`
- Test: `src/features/progress/lib/weakness.test.ts`

**Interfaces:**
- Consumes: `Digest` dan `PROGRESS` (Task 2); `Phase`, `PHASES` (Task 1); `familyOf`, `tokens`, `EcoLine`, `parseLines` dari opening-trainer.
- Produces:
  - `type Weakness = { kind: 'phase'; phase: Phase; rate: number; baseline: number; moves: number; impact: number } | { kind: 'opening'; family: string; color: Color; games: number; score: number; exitPly: number | null; exitSan: string[]; impact: number }`
  - `type Report = { games: number; accuracy: number | null; trend: number | null; need: number; weaknesses: Weakness[] }`
  - `buildReport(digests: Digest[]): Report`
  - `findExitLine(lines: EcoLine[], san: string[]): EcoLine | null`

- [ ] **Step 1: Export helpers from opening-trainer**

Di `src/features/opening-trainer/lib/lines.ts` ubah `const tokens =` menjadi `export const tokens =`. Ganti isi `src/features/opening-trainer/index.ts`:

```ts
export { OpeningTrainer } from './components/OpeningTrainer'
export { familyOf, loadEcoLines, tokens } from './lib/lines'
export type { EcoLine } from './lib/lines'
```

- [ ] **Step 2: Write the failing test**

```ts
// src/features/progress/lib/weakness.test.ts
import { describe, expect, it } from 'vitest'
import { parseLines } from '@/features/opening-trainer/lib/lines'
import type { Digest } from './digest'
import { buildReport, findExitLine } from './weakness'

const phases = (o: number[] = [0, 0], m: number[] = [0, 0], e: number[] = [0, 0]) => ({
  opening: { moves: o[0], errors: o[1] },
  middle: { moves: m[0], errors: m[1] },
  end: { moves: e[0], errors: e[1] },
})
let n = 0
const dg = (over: Partial<Digest> = {}): Digest => ({
  key: `k${n++}`, playedAt: n, color: 'w', result: 'win', opening: null, accuracy: 80, phases: phases(), exit: null, ...over,
})

describe('buildReport', () => {
  it('kurang dari 5 game: tidak ada klaim, hanya butuh berapa lagi', () => {
    const r = buildReport([dg(), dg(), dg()])
    expect(r).toMatchObject({ games: 3, need: 2, weaknesses: [] })
  })

  it('menandai fase dengan tingkat kesalahan >= 1,5x rata-rata dan cukup langkah', () => {
    const ds = Array.from({ length: 6 }, () => dg({ phases: phases([20, 1], [20, 6], [5, 0]) }))
    const r = buildReport(ds)
    expect(r.need).toBe(0)
    expect(r.weaknesses).toHaveLength(1)
    const w = r.weaknesses[0]
    expect(w).toMatchObject({ kind: 'phase', phase: 'middle', moves: 120 })
    expect(w.impact).toBeCloseTo((0.3 - 42 / 270) * 120, 5)
  })

  it('fase dengan kurang dari 40 langkah tidak ditandai', () => {
    const ds = Array.from({ length: 6 }, () => dg({ phases: phases([2, 0], [5, 4], [2, 0]) }))
    expect(buildReport(ds).weaknesses).toEqual([])
  })

  it('menandai opening dengan skor rendah dan menyertakan titik keluar teori terbanyak', () => {
    const sic = { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation' }
    const exit = { ply: 5, san: ['e4', 'c5', 'Nf3', 'd6'] }
    const ds = [
      dg({ color: 'b', result: 'loss', opening: sic, exit }),
      dg({ color: 'b', result: 'loss', opening: sic, exit }),
      dg({ color: 'b', result: 'loss', opening: sic }),
      dg({ opening: { eco: 'C50', name: 'Italian Game' } }),
      dg({ opening: { eco: 'C50', name: 'Italian Game' } }),
      dg({ opening: { eco: 'C50', name: 'Italian Game' } }),
    ]
    const r = buildReport(ds)
    expect(r.weaknesses).toHaveLength(1)
    expect(r.weaknesses[0]).toMatchObject({
      kind: 'opening', family: 'Sicilian Defense', color: 'b', games: 3, score: 0, exitPly: 5, exitSan: exit.san,
    })
  })

  it('opening dengan kurang dari 3 game tidak ditandai', () => {
    const sic = { eco: 'B90', name: 'Sicilian Defense' }
    const ds = [
      dg({ color: 'b', result: 'loss', opening: sic }), dg({ color: 'b', result: 'loss', opening: sic }),
      dg(), dg(), dg(),
    ]
    expect(buildReport(ds).weaknesses).toEqual([])
  })

  it('sisi yang berbeda pada keluarga yang sama dihitung terpisah', () => {
    const sic = { eco: 'B90', name: 'Sicilian Defense' }
    const ds = [
      dg({ color: 'b', result: 'loss', opening: sic }), dg({ color: 'b', result: 'loss', opening: sic }),
      dg({ color: 'w', result: 'loss', opening: sic }), dg(), dg(),
    ]
    expect(buildReport(ds).weaknesses).toEqual([])
  })

  it('maksimal 5 temuan', () => {
    const ds = Array.from({ length: 7 }, (_, f) =>
      Array.from({ length: 3 }, () => dg({ result: 'loss', opening: { eco: 'A00', name: `Family ${f}` } })),
    ).flat()
    expect(buildReport(ds).weaknesses).toHaveLength(5)
  })

  it('ringkasan: rata-rata akurasi dan tren butuh 20 game', () => {
    const old = Array.from({ length: 10 }, (_, i) => dg({ playedAt: i, accuracy: 70 }))
    const recent = Array.from({ length: 10 }, (_, i) => dg({ playedAt: 100 + i, accuracy: 80 }))
    expect(buildReport([...old, ...recent])).toMatchObject({ games: 20, accuracy: 75, trend: 10 })
    expect(buildReport(recent).trend).toBeNull()
  })
})

describe('findExitLine', () => {
  const lines = parseLines({
    version: 1,
    lines: [
      ['C60', 'Ruy Lopez', '1. e4 e5 2. Nf3 Nc6 3. Bb5'],
      ['C44', "King's Knight Opening", '1. e4 e5 2. Nf3'],
      ['B20', 'Sicilian Defense', '1. e4 c5'],
    ],
  })
  it('jalur terpendek yang diawali langkah buku dan lebih panjang darinya', () => {
    expect(findExitLine(lines, ['e4', 'e5'])?.name).toBe("King's Knight Opening")
    expect(findExitLine(lines, ['e4', 'e5', 'Nf3', 'Nc6'])?.name).toBe('Ruy Lopez')
  })
  it('null bila tidak ada jalur lanjutan atau langkah buku kosong', () => {
    expect(findExitLine(lines, ['d4'])).toBeNull()
    expect(findExitLine(lines, ['e4', 'c5'])).toBeNull()
    expect(findExitLine(lines, [])).toBeNull()
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/features/progress/lib/weakness.test.ts`
Expected: FAIL (modul `./weakness` tidak ditemukan).

- [ ] **Step 4: Write minimal implementation**

```ts
// src/features/progress/lib/weakness.ts
import { familyOf, tokens, type EcoLine } from '@/features/opening-trainer'
import { PHASES, type Phase } from '@/shared/lib/phase'
import type { Color } from '@/shared/types/chess'
import { PROGRESS } from './config'
import type { Digest } from './digest'

export type Weakness =
  | { kind: 'phase'; phase: Phase; rate: number; baseline: number; moves: number; impact: number }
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

export function buildReport(digests: Digest[]): Report {
  const games = digests.length
  const w = PROGRESS.trendWindow
  const byNew = [...digests].sort((a, b) => b.playedAt - a.playedAt)
  const recent = games >= 2 * w ? meanAccuracy(byNew.slice(0, w)) : null
  const before = games >= 2 * w ? meanAccuracy(byNew.slice(w, 2 * w)) : null
  const base = { games, accuracy: meanAccuracy(digests), trend: recent !== null && before !== null ? recent - before : null }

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

  return { ...base, need: 0, weaknesses: out.sort((a, b) => b.impact - a.impact).slice(0, PROGRESS.maxItems) }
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
```

- [ ] **Step 5: Run tests and typecheck**

Run: `npx vitest run src/features/progress src/features/opening-trainer && npm run typecheck`
Expected: PASS; typecheck bersih.

- [ ] **Step 6: Commit**

```bash
git add src/features/opening-trainer src/features/progress
git commit -m "feat: add weakness report logic"
```

---

### Task 5: Mencatat digest dan kartu saat game disimpan

**Files:**
- Modify: `src/features/game-review/index.ts` (ekspor `saveGame`, `STORAGE_KEY`, `MAX_GAMES`)
- Modify: `src/features/game-review/hooks/useGameReview.ts`
- Modify: `src/features/game-review/components/ReviewWorkbench.tsx:17,24`
- Modify: `src/routes/review.tsx`
- Create: `src/features/progress/lib/record.ts`, `src/features/progress/index.ts`
- Test: `src/features/progress/lib/record.test.ts`

**Interfaces:**
- Consumes: `makeDigest`, `ensureDigests`, `saveDigest` (Task 2); `ensureDeck`, `addCards`, `loadDeck`, `saveDeck`, `puzzlesFrom` (Task 3); `loadUsernames` (Task 2).
- Produces: `recordGame(kv, game: SavedGame, now?: number): void`; `onGameSaved(game: SavedGame): void` (memakai `browserStorage()`); `useGameReview(onSaved?: (g: SavedGame) => void)`; prop `onSaved` pada `ReviewWorkbench`.

- [ ] **Step 1: Write the failing test**

```ts
// src/features/progress/lib/record.test.ts
import { expect, it } from 'vitest'
import { makeSavedGame, saveGame } from '@/features/game-review/lib/history'
import type { ReviewResult } from '@/features/game-review/lib/review'
import { loadDeck } from '@/features/puzzles'
import { loadDigests } from './digest'
import { recordGame } from './record'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const RESULT = {
  fens: [START],
  evals: [{ fen: START, lines: [{ eval: { cp: 0 }, pv: ['e2e4', 'e7e5', 'g1f3'] }] }],
  moves: [{ ply: 1, san: 'a3', uci: 'a2a3', best: 'e2e4', label: 'blunder', eval: { cp: -300 } }],
  accuracy: { white: 50, black: 60 }, opening: null, leftTheoryPly: null,
} as unknown as ReviewResult
const PGN = '[White "Me"]\n[Black "Opp"]\n[Result "0-1"]\n\n1. a3 e5 0-1'

function setup(username?: string) {
  const kv = mem()
  if (username) kv.setItem('le-chess:lichess-user', username)
  const game = makeSavedGame(PGN, 14, RESULT, 1_000)
  saveGame(kv, game)
  return { kv, game }
}

it('menyimpan digest dan kartu Leitner; mengulang tidak menggandakan', () => {
  const { kv, game } = setup('me')
  recordGame(kv, game, 5)
  recordGame(kv, game, 6)
  expect(loadDigests(kv)).toHaveLength(1)
  expect(loadDigests(kv)[0]).toMatchObject({ color: 'w', result: 'loss' })
  expect(loadDeck(kv)).toHaveLength(1)
})

it('tanpa username yang cocok: tidak ada digest, kartu tetap dibuat', () => {
  const { kv, game } = setup()
  recordGame(kv, game, 5)
  expect(loadDigests(kv)).toEqual([])
  expect(loadDeck(kv)).toHaveLength(1)
})

it('game lama yang masih tersimpan ikut diisi saat pertama kali', () => {
  const { kv } = setup('me')
  const second = makeSavedGame(PGN.replace('a3', 'h3'), 14, RESULT, 2_000)
  saveGame(kv, second)
  recordGame(kv, second, 5)
  expect(loadDigests(kv)).toHaveLength(2)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/progress/lib/record.test.ts`
Expected: FAIL (modul `./record` tidak ditemukan).

- [ ] **Step 3: Write minimal implementation**

Tambahkan ke `src/features/game-review/index.ts`:

```ts
export { MAX_GAMES, saveGame, STORAGE_KEY } from './lib/history'
```

```ts
// src/features/progress/lib/record.ts
import { browserStorage, listGames, type SavedGame } from '@/features/game-review'
import { addCards, ensureDeck, loadDeck, puzzlesFrom, saveDeck } from '@/features/puzzles'
import { ensureDigests, makeDigest, saveDigest } from './digest'
import { loadUsernames } from './identity'

type KV = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Dipanggil sesudah game tersimpan: menambah digest (bila username cocok) dan kartu Leitner.
 * `ensure*` dulu supaya pengguna lama langsung terisi dari game yang masih tersimpan.
 */
export function recordGame(kv: KV, game: SavedGame, now: number = Date.now()): void {
  const games = listGames(kv)
  const names = loadUsernames(kv)
  ensureDigests(kv, games, names)
  ensureDeck(kv, games, now)
  const digest = makeDigest(game, names)
  if (digest) saveDigest(kv, digest)
  saveDeck(kv, addCards(loadDeck(kv), puzzlesFrom([game]), now))
}

export function onGameSaved(game: SavedGame): void {
  const kv = browserStorage()
  if (kv) recordGame(kv, game)
}
```

```ts
// src/features/progress/index.ts
export { onGameSaved } from './lib/record'
```

Ubah `src/features/game-review/hooks/useGameReview.ts`:

```ts
import { browserStorage, makeSavedGame, saveGame, type SavedGame } from '../lib/history'

export function useGameReview(onSaved?: (game: SavedGame) => void) {
  const [state, setState] = useState<ReviewState>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)
  const engine = useRef<Engine | null>(null)
  const saved = useRef(onSaved)
  saved.current = onSaved
```

dan ganti blok penyimpanan di `start`:

```ts
        const store = browserStorage()
        if (store) {
          const game = makeSavedGame(pgn, depth, result)
          // Gagal simpan, atau gagal mencatat laporan, tidak boleh mengganggu review.
          if (saveGame(store, game)) {
            try { saved.current?.(game) } catch { /* abaikan */ }
          }
        }
```

`ReviewWorkbench.tsx`:

```ts
import type { SavedGame } from '../lib/history'  // gabungkan dengan import history yang ada: `browserStorage, getGame, type SavedGame`

export function ReviewWorkbench({ gameId, onSaved }: { gameId?: string; onSaved?: (game: SavedGame) => void }) {
  ...
  const { state, start, cancel, show } = useGameReview(onSaved)
```

`src/routes/review.tsx`:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { ReviewWorkbench } from '@/features/game-review'
import { onGameSaved } from '@/features/progress'

export const Route = createFileRoute('/review')({
  validateSearch: (s: Record<string, unknown>): { game?: string } => (typeof s.game === 'string' ? { game: s.game } : {}),
  component: Review,
})

function Review() {
  return <ReviewWorkbench gameId={Route.useSearch().game} onSaved={onGameSaved} />
}
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run && npm run typecheck`
Expected: seluruh tes PASS (termasuk tes lama); typecheck bersih.

- [ ] **Step 5: Commit**

```bash
git add src/features/game-review src/features/progress src/routes/review.tsx
git commit -m "feat: record digest and Leitner cards when a review is saved"
```

---

### Task 6: Latih sampai titik keluar teori (`stop`)

**Files:**
- Modify: `src/routes/latihan.tsx`
- Modify: `src/features/opening-trainer/components/OpeningTrainer.tsx`
- Modify: `src/features/opening-trainer/components/TrainingSession.tsx:26-28`

**Interfaces:**
- Consumes: `resolveColor`, `lineToUci` (sudah ada).
- Produces: parameter pencarian `/latihan?line=<id>&color=<w|b>&stop=<ply>`; prop `stopAt?: number` pada `TrainingSession` dan `stop?: number` pada `OpeningTrainer`. Tidak ada perubahan di `trainer.ts`.

Perilaku ini bersifat UI (tes hanya untuk `lib/`), jadi verifikasinya typecheck + cek manual.

- [ ] **Step 1: Route**

Ganti `Search` dan `validateSearch` di `src/routes/latihan.tsx`:

```tsx
type Search = { line?: number; color?: 'w' | 'b'; stop?: number }

const int = (v: unknown, min: number) => {
  const n = v === undefined ? NaN : Number(v)
  return Number.isInteger(n) && n >= min ? n : undefined
}

export const Route = createFileRoute('/latihan')({
  // Kunci dikembalikan eksplisit (undefined bila tak valid): search anak digabung dengan search induk,
  // jadi kunci yang sekadar dihilangkan tetap membawa nilai mentahnya.
  validateSearch: (s: Record<string, unknown>): Search => ({
    line: int(s.line, 0),
    color: s.color === 'w' || s.color === 'b' ? s.color : undefined,
    stop: int(s.stop, 1),
  }),
  component: Latihan,
})

function Latihan() {
  const { line, color, stop } = Route.useSearch()
  return <OpeningTrainer lineId={line} color={color} stop={stop} />
}
```

- [ ] **Step 2: OpeningTrainer dan TrainingSession**

`OpeningTrainer.tsx`: ubah `type Props = { lineId?: number; color?: Color; stop?: number }`, tanda tangan `OpeningTrainer({ lineId, color, stop }: Props)`, dan dua baris terakhir:

```tsx
  // Jalur dipotong di titik keluar teori; sisi dipilih menurut panjang yang dilatih.
  const plies = Math.min(stop ?? line.plies, line.plies)
  const chosen = resolveColor(plies, color)
  return <TrainingSession key={`${line.id}-${chosen}-${plies}`} line={line} color={chosen} eco={data.eco} stopAt={stop} />
```

`TrainingSession.tsx` (baris 26-28):

```tsx
type Props = { line: EcoLine; color: Color; eco: Eco; stopAt?: number }

export function TrainingSession({ line, color, eco, stopAt }: Props) {
  // stopAt memotong jalur: latihan berhenti tepat setelah langkah buku di titik keluar teori.
  const uciLine = useMemo(() => lineToUci(line.pgn).slice(0, stopAt), [line, stopAt])
```

- [ ] **Step 3: Verify**

Run: `npm run typecheck && npx vitest run src/features/opening-trainer`
Expected: bersih, tes lama tetap PASS.

Manual (opsional bila server dev tersedia): `npm run dev`, buka `/latihan?line=0&stop=3`. Latihan harus berhenti setelah 3 ply dan ringkasan muncul.

- [ ] **Step 4: Commit**

```bash
git add src/routes/latihan.tsx src/features/opening-trainer
git commit -m "feat: train an opening line up to a stop ply"
```

---

### Task 7: Sesi puzzle memakai antrean Leitner

**Files:**
- Modify: `src/features/puzzles/components/OwnMistakes.tsx` (tulis ulang)
- Modify: `src/features/puzzles/components/Puzzles.tsx`
- Modify: `src/routes/puzzle.tsx`

**Interfaces:**
- Consumes: `dueCards`, `ensureDeck`, `grade`, `loadDeck`, `nextDue`, `saveDeck`, `toPuzzle`, `DAY_MS`, `Card` (Task 3); `Phase`, `PHASES`, `PHASE_LABEL` (Task 1).
- Produces: `OwnMistakes({ phase }: { phase?: Phase })`; `Puzzles({ mode, phase }: { mode?: 'rated'|'rush'|'own'; phase?: Phase })`; rute `/puzzle?mode=own&phase=middle`.

- [ ] **Step 1: Tulis ulang `OwnMistakes.tsx`**

```tsx
import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'
import { PHASE_LABEL, type Phase } from '@/shared/lib/phase'
import { DAY_MS, dueCards, ensureDeck, grade, loadDeck, nextDue, saveDeck, toPuzzle, type Card } from '../lib/leitner'
import { applyResult, loadStats, saveStats, START_STATS } from '../lib/puzzles'
import { Solver } from './Solver'
import { StatsPanel } from './StatsPanel'

/** Puzzle dari langkah salah di game yang sudah kamu review, dijadwalkan ulang dengan kotak Leitner. */
export function OwnMistakes({ phase }: { phase?: Phase }) {
  const [deck, setDeck] = useState<Card[] | null>(null)
  // Antrean sesi (id kartu). Kartu yang gagal ditambahkan ke ujung supaya dicoba lagi hari ini.
  const [queue, setQueue] = useState<string[]>([])
  const [stats, setStats] = useState(START_STATS)
  const [i, setI] = useState(0)

  useEffect(() => {
    const kv = browserStorage()
    if (!kv) {
      setDeck([])
      return
    }
    const now = Date.now()
    ensureDeck(kv, listGames(kv), now)
    const d = loadDeck(kv)
    setDeck(d)
    setQueue(dueCards(d, now, phase).map((c) => c.id))
    setStats(loadStats(kv, 'game'))
    setI(0)
  }, [phase])

  if (deck === null) return null
  const card = deck.find((c) => c.id === queue[i])
  if (!card) {
    const upcoming = nextDue(deck, Date.now())
    const days = upcoming === null ? null : Math.max(1, Math.ceil((upcoming - Date.now()) / DAY_MS))
    const title = deck.length === 0
      ? 'Belum ada puzzle.'
      : queue.length === 0
        ? `Tidak ada puzzle jatuh tempo${phase ? ` di fase ${PHASE_LABEL[phase].toLowerCase()}` : ''}.`
        : 'Semua puzzle hari ini selesai.'
    return (
      <div className="panel">
        <p>
          <strong>{title}</strong>{' '}
          {deck.length === 0 ? 'Puzzle dibuat dari langkah salah di game yang sudah kamu review.' : days ? `Berikutnya ${days} hari lagi.` : ''}
        </p>
        <div className="row">
          <Button asChild><Link to="/review">Review game</Link></Button>
          {phase && <Button asChild variant="outline"><Link to="/puzzle" search={{ mode: 'own' }}>Semua fase</Link></Button>}
        </div>
      </div>
    )
  }

  const onScore = (clean: boolean) => {
    const updated = grade(card, clean, Date.now())
    const next = deck.map((c) => (c.id === card.id ? updated : c))
    setDeck(next)
    if (!clean) setQueue((q) => [...q, card.id])
    const s = applyResult(stats, card.rating, clean)
    setStats(s)
    const kv = browserStorage()
    if (kv) {
      saveDeck(kv, next)
      saveStats(kv, 'game', s)
    }
  }
  return (
    <Solver
      key={`${card.id}-${i}`}
      puzzle={toPuzzle(card)}
      top={<><StatsPanel stats={stats} /><p>Puzzle {i + 1} dari {queue.length}{phase ? ` · ${PHASE_LABEL[phase]}` : ''}</p></>}
      onScore={onScore}
      onNext={() => setI(i + 1)}
      nextLabel={i + 1 < queue.length ? 'Puzzle berikutnya' : 'Selesai'}
    />
  )
}
```

- [ ] **Step 2: `Puzzles.tsx` menerima `mode` dan `phase`**

Ubah di `src/features/puzzles/components/Puzzles.tsx`:

```tsx
import type { Phase } from '@/shared/lib/phase'
// ...
export function Puzzles({ mode: initial, phase }: { mode?: Mode; phase?: Phase }) {
  const [mode, setMode] = useState<Mode>(initial ?? 'rated')
```

dan `{mode === 'own' ? <OwnMistakes />` menjadi `{mode === 'own' ? <OwnMistakes phase={phase} />`. Ekspor tipe `Mode` bila perlu: `export type Mode = ...` (ubah deklarasi `type Mode` menjadi `export type Mode`).

- [ ] **Step 3: Rute `/puzzle`**

```tsx
// src/routes/puzzle.tsx
import { createFileRoute } from '@tanstack/react-router'
import { Puzzles } from '@/features/puzzles'
import { PHASES, type Phase } from '@/shared/lib/phase'

type Search = { mode?: 'rated' | 'rush' | 'own'; phase?: Phase }

export const Route = createFileRoute('/puzzle')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    mode: s.mode === 'rated' || s.mode === 'rush' || s.mode === 'own' ? s.mode : undefined,
    phase: PHASES.find((p) => p === s.phase),
  }),
  component: PuzzleRoute,
})

function PuzzleRoute() {
  const { mode, phase } = Route.useSearch()
  // key: tautan dari laporan harus memulai ulang sesi walau halaman sudah terbuka.
  return <Puzzles key={`${mode}-${phase}`} mode={mode} phase={phase} />
}
```

- [ ] **Step 4: Verify**

Run: `npm run typecheck && npx vitest run`
Expected: bersih, seluruh tes PASS.

Manual: `npm run dev`, review game sampel di `/review`, buka `/puzzle?mode=own`. Salah satu puzzle dijawab benar: ia tidak muncul lagi di sesi berikutnya (jatuh tempo besok). Dijawab salah: muncul lagi di ujung antrean sesi itu.

- [ ] **Step 5: Commit**

```bash
git add src/features/puzzles src/routes/puzzle.tsx
git commit -m "feat: run own-mistake puzzles from the Leitner queue"
```

---

### Task 8: Halaman `/laporan`, cadangan JSON, dan menu

**Files:**
- Create: `src/features/progress/lib/backup.ts`, `src/features/progress/components/Laporan.tsx`, `src/routes/laporan.tsx`
- Modify: `src/features/progress/index.ts`
- Modify: `src/shared/components/SiteHeader.tsx`, `src/styles/theme.css:229-230,242-243`
- Regenerate: `src/routeTree.gen.ts`
- Test: `src/features/progress/lib/backup.test.ts`

**Interfaces:**
- Consumes: semua dari Task 2–5; `loadStats`, `saveStats`, `START_STATS`, `isCard`, `mergeCards`, `loadDeck`, `saveDeck` dari `@/features/puzzles`; `listGames`, `saveGame`, `STORAGE_KEY`, `MAX_GAMES` dari `@/features/game-review`.
- Produces: `exportBackup(kv): Backup`; `importBackup(kv, text: string): { ok: true; digests: number; cards: number; games: number } | { ok: false; error: string }`; komponen `Laporan`.

- [ ] **Step 1: Write the failing test**

```ts
// src/features/progress/lib/backup.test.ts
import { describe, expect, it } from 'vitest'
import { makeSavedGame, saveGame } from '@/features/game-review/lib/history'
import type { ReviewResult } from '@/features/game-review/lib/review'
import { loadDeck, saveDeck, loadStats, saveStats, START_STATS, type Card } from '@/features/puzzles'
import { exportBackup, importBackup } from './backup'
import { loadDigests, saveDigest, type Digest } from './digest'

type KV = Pick<Storage, 'getItem' | 'setItem'>
const mem = (): KV => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}
const digest = (key: string): Digest => ({
  key, playedAt: 1, color: 'w', result: 'win', opening: null, accuracy: 80,
  phases: { opening: { moves: 1, errors: 0 }, middle: { moves: 0, errors: 0 }, end: { moves: 0, errors: 0 } }, exit: null,
})
const card: Card = { id: 'c', fen: 'F', line: ['e2e4'], color: 'w', rating: 1200, ply: 3, level: 1, due: 5 }
const RESULT = { fens: [], evals: [], moves: [], accuracy: { white: 1, black: 1 }, opening: null, leftTheoryPly: null } as unknown as ReviewResult

function filled(): KV {
  const kv = mem()
  saveDigest(kv, digest('d1'))
  saveDeck(kv, [card])
  saveGame(kv, makeSavedGame('1. e4 e5', 14, RESULT, 1_000))
  saveStats(kv, 'game', { ...START_STATS, solved: 4 })
  return kv
}

describe('cadangan', () => {
  it('ekspor lalu impor ke penyimpanan kosong memulihkan semuanya', () => {
    const out = mem()
    const r = importBackup(out, JSON.stringify(exportBackup(filled())))
    expect(r).toEqual({ ok: true, digests: 1, cards: 1, games: 1 })
    expect(loadDigests(out)).toEqual([digest('d1')])
    expect(loadDeck(out)).toEqual([card])
    expect(loadStats(out, 'game').solved).toBe(4)
  })

  it('impor menggabungkan: mengulang tidak menggandakan, data lokal dipertahankan', () => {
    const kv = filled()
    saveDigest(kv, digest('local-only'))
    const text = JSON.stringify(exportBackup(filled()))
    importBackup(kv, text)
    importBackup(kv, text)
    expect(loadDigests(kv).map((d) => d.key).sort()).toEqual(['d1', 'local-only'])
    expect(loadDeck(kv)).toHaveLength(1)
  })

  it('statistik: yang punya lebih banyak percobaan menang', () => {
    const kv = mem()
    saveStats(kv, 'game', { ...START_STATS, solved: 10 })
    importBackup(kv, JSON.stringify(exportBackup(filled()))) // solved 4 < 10
    expect(loadStats(kv, 'game').solved).toBe(10)
  })

  it('berkas rusak ditolak dan data lama tidak berubah', () => {
    const kv = filled()
    const before = JSON.stringify(exportBackup(kv))
    expect(importBackup(kv, '{oops')).toMatchObject({ ok: false })
    expect(importBackup(kv, JSON.stringify({ app: 'lain', version: 1 }))).toMatchObject({ ok: false })
    expect(importBackup(kv, JSON.stringify({ app: 'le-chess', version: 2 }))).toMatchObject({ ok: false })
    expect(JSON.stringify(exportBackup(kv))).toBe(before)
  })

  it('entri yang bentuknya salah dibuang, sisanya tetap masuk', () => {
    const kv = mem()
    const text = JSON.stringify({ ...exportBackup(filled()), digests: [{ key: 1 }, digest('ok')], deck: [{ id: 1 }] })
    expect(importBackup(kv, text)).toMatchObject({ ok: true, digests: 1, cards: 0 })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/progress/lib/backup.test.ts`
Expected: FAIL (modul `./backup` tidak ditemukan).

- [ ] **Step 3: Write `backup.ts`**

```ts
// src/features/progress/lib/backup.ts
import { listGames, MAX_GAMES, saveGame, STORAGE_KEY, type SavedGame } from '@/features/game-review'
import {
  isCard, loadDeck, loadStats, mergeCards, saveDeck, saveStats, START_STATS, type Card, type Stats,
} from '@/features/puzzles'
import { isDigest, loadDigests, writeDigests, type Digest } from './digest'

type KV = Pick<Storage, 'getItem' | 'setItem'>

export type Backup = {
  app: 'le-chess'
  version: 1
  digests: Digest[]
  deck: Card[]
  games: SavedGame[]
  stats: { game: Stats; lichess: Stats }
}

export type ImportResult =
  | { ok: true; digests: number; cards: number; games: number }
  | { ok: false; error: string }

export const exportBackup = (kv: KV): Backup => ({
  app: 'le-chess',
  version: 1,
  digests: loadDigests(kv),
  deck: loadDeck(kv),
  games: listGames(kv),
  stats: { game: loadStats(kv, 'game'), lichess: loadStats(kv, 'lichess') },
})

/** Memvalidasi game lewat pembaca riwayat yang sudah ada, tanpa menyentuh penyimpanan asli. */
function validGames(raw: unknown): SavedGame[] {
  const m = new Map<string, string>()
  m.set(STORAGE_KEY, JSON.stringify({ version: 1, games: Array.isArray(raw) ? raw : [] }))
  return listGames({ getItem: (k) => m.get(k) ?? null, setItem: () => undefined })
}

/** Menggabungkan, bukan menimpa: kunci yang sama dipertahankan dari data lokal. */
export function importBackup(kv: KV, text: string): ImportResult {
  let b: Partial<Backup> | null
  try {
    b = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Berkas bukan JSON yang valid.' }
  }
  if (!b || b.app !== 'le-chess' || b.version !== 1) return { ok: false, error: 'Berkas bukan cadangan le-chess versi ini.' }

  const digests = Array.isArray(b.digests) ? b.digests.filter(isDigest) : []
  const cards = Array.isArray(b.deck) ? b.deck.filter(isCard) : []
  const games = validGames(b.games)

  const byKey = new Map(loadDigests(kv).map((d) => [d.key, d]))
  for (const d of digests) if (!byKey.has(d.key)) byKey.set(d.key, d)
  writeDigests(kv, [...byKey.values()].sort((x, y) => y.playedAt - x.playedAt))

  saveDeck(kv, mergeCards(loadDeck(kv), cards))

  // Tertua dulu agar yang terbaru berakhir di depan; game lama tidak menggeser game lokal yang lebih baru.
  for (const g of [...games].sort((x, y) => x.savedAt - y.savedAt)) {
    const local = listGames(kv)
    if (local.length >= MAX_GAMES && g.savedAt < Math.min(...local.map((x) => x.savedAt))) continue
    saveGame(kv, g)
  }

  for (const src of ['game', 'lichess'] as const) {
    const inc = b.stats?.[src]
    if (!inc || typeof inc.solved !== 'number' || typeof inc.failed !== 'number') continue
    const cur = loadStats(kv, src)
    if (inc.solved + inc.failed > cur.solved + cur.failed) saveStats(kv, src, { ...START_STATS, ...inc })
  }

  return { ok: true, digests: digests.length, cards: cards.length, games: games.length }
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/features/progress`
Expected: PASS.

- [ ] **Step 5: Komponen `Laporan.tsx`**

```tsx
// src/features/progress/components/Laporan.tsx
import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames } from '@/features/game-review'
import { loadEcoLines, type EcoLine } from '@/features/opening-trainer'
import { Button } from '@/shared/components/ui/button'
import { PHASE_LABEL } from '@/shared/lib/phase'
import { exportBackup, importBackup } from '../lib/backup'
import { ensureDigests, loadDigests, makeDigest } from '../lib/digest'
import { loadUsernames } from '../lib/identity'
import { buildReport, findExitLine, type Report, type Weakness } from '../lib/weakness'

const pct = (x: number) => `${Math.round(x * 100)}%`

function Item({ w, lines }: { w: Weakness; lines: EcoLine[] | null }) {
  if (w.kind === 'phase') {
    return (
      <section className="panel">
        <p><strong>{PHASE_LABEL[w.phase]}</strong>: {pct(w.rate)} langkahmu salah (rata-rata {pct(w.baseline)}).</p>
        <div><Button asChild><Link to="/puzzle" search={{ mode: 'own', phase: w.phase }}>Latih kesalahan fase ini</Link></Button></div>
      </section>
    )
  }
  const line = lines && w.exitPly ? findExitLine(lines, w.exitSan) : null
  return (
    <section className="panel">
      <p>
        <strong>{w.family}</strong> sebagai {w.color === 'w' ? 'Putih' : 'Hitam'}: {w.games} game, skor {pct(w.score)}
        {w.exitPly ? `, keluar teori di ply ${w.exitPly}` : ''}.
      </p>
      {line && (
        <div>
          <Button asChild>
            <Link to="/latihan" search={{ line: line.id, color: w.color, stop: w.exitPly ?? undefined }}>Latih sampai titik keluar</Link>
          </Button>
        </div>
      )}
    </section>
  )
}

export function Laporan() {
  const [data, setData] = useState<{ report: Report; skipped: number; saved: number } | null>(null)
  const [lines, setLines] = useState<EcoLine[] | null>(null)
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)

  const refresh = useCallback(() => {
    const kv = browserStorage()
    if (!kv) {
      setData({ report: buildReport([]), skipped: 0, saved: 0 })
      return
    }
    const games = listGames(kv)
    const names = loadUsernames(kv)
    ensureDigests(kv, games, names)
    setData({
      report: buildReport(loadDigests(kv)),
      skipped: games.filter((g) => makeDigest(g, names) === null).length,
      saved: games.length,
    })
  }, [])

  useEffect(() => {
    refresh()
    // Data ECO gagal dimuat: temuan tetap tampil, hanya tombol latihan opening yang hilang.
    loadEcoLines().then(setLines, () => setLines(null))
  }, [refresh])

  const download = () => {
    const kv = browserStorage()
    if (!kv) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportBackup(kv))], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'le-chess-cadangan.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const upload = async (file: File | undefined) => {
    const kv = browserStorage()
    if (!file || !kv) return
    const r = importBackup(kv, await file.text())
    setNote(r.ok
      ? { text: `Cadangan digabung: ${r.digests} catatan, ${r.cards} puzzle, ${r.games} game.`, error: false }
      : { text: r.error, error: true })
    if (r.ok) refresh()
  }

  if (!data) return <main className="page"><h1>Laporan</h1></main>
  const { report, skipped, saved } = data

  return (
    <main className="page">
      <h1>Laporan</h1>
      <p>
        {report.games} game dihitung
        {report.accuracy !== null ? `, akurasi rata-rata ${Math.round(report.accuracy)}%` : ''}
        {report.trend !== null ? ` (${report.trend >= 0 ? '+' : ''}${report.trend.toFixed(1)} dibanding 10 game sebelumnya)` : ''}.
        {skipped > 0 ? ` ${skipped} dari ${saved} game tersimpan tidak dihitung: username tidak cocok atau game belum selesai.` : ''}
      </p>

      {report.need > 0 ? (
        <div className="panel">
          <p><strong>Butuh {report.need} game lagi.</strong> Laporan baru bermakna setelah 5 game yang kamu mainkan direview.
            Isi username di import Lichess atau Chess.com supaya aplikasi tahu sisi mana milikmu.</p>
          <div><Button asChild><Link to="/review">Review game</Link></Button></div>
        </div>
      ) : report.weaknesses.length === 0 ? (
        <div className="panel"><p><strong>Belum ada kelemahan yang menonjol.</strong> Terus review game; laporan memperbarui diri.</p></div>
      ) : (
        report.weaknesses.map((w, i) => <Item key={i} w={w} lines={lines} />)
      )}

      <div className="panel">
        <p><strong>Cadangan</strong>: data disimpan di browser ini. Unduh cadangan sebelum membersihkan browser, atau untuk pindah perangkat.</p>
        <div className="row">
          <Button variant="outline" onClick={download}>Ekspor JSON</Button>
          <label className="row">
            <span>Impor JSON</span>
            <input type="file" accept="application/json,.json" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>
        {note && <p role={note.error ? 'alert' : 'status'} className={note.error ? 'error' : undefined}>{note.text}</p>}
      </div>
    </main>
  )
}
```

- [ ] **Step 6: Rute, ekspor, menu, CSS**

```tsx
// src/routes/laporan.tsx
import { createFileRoute } from '@tanstack/react-router'
import { Laporan } from '@/features/progress'

export const Route = createFileRoute('/laporan')({ component: Laporan })
```

`src/features/progress/index.ts`:

```ts
export { Laporan } from './components/Laporan'
export { onGameSaved } from './lib/record'
```

`src/shared/components/SiteHeader.tsx`: tambah `TrendingUp` ke impor lucide-react dan satu entri di `MENU`:

```ts
import { ChessKnight, House, ScanSearch, Dumbbell, Puzzle, TrendingUp } from 'lucide-react'
// ...
  { to: '/puzzle', label: 'Puzzle', Icon: Puzzle },
  { to: '/laporan', label: 'Laporan', Icon: TrendingUp },
```

`src/styles/theme.css`: `grid-template-columns: repeat(4, 1fr)` → `repeat(5, 1fr)` (baris 229) dan lebar dock desktop `min(480px, …)` → `min(560px, …)` (baris 243).

- [ ] **Step 7: Bangkitkan route tree dan verifikasi**

Run: `npm run generate-routes && npm run typecheck && npx vitest run`
Expected: `src/routeTree.gen.ts` memuat `/laporan`; typecheck bersih; seluruh tes PASS.

Manual: `npm run dev`. Di `/review` isi username yang ada di PGN, review ≥ 5 game (atau impor dari Lichess/Chess.com), lalu buka `/laporan`. Cek: dock muat 5 item di layar sempit, daftar kelemahan tampil, tombol aksi membuka `/puzzle?mode=own&phase=…` dan `/latihan?line=…&stop=…`, ekspor lalu impor menghasilkan pesan "Cadangan digabung".

- [ ] **Step 8: Commit**

```bash
git add src/features/progress src/routes src/shared/components/SiteHeader.tsx src/styles/theme.css src/routeTree.gen.ts
git commit -m "feat: add weakness report page with backup and menu entry"
```

---

### Task 9: Samakan spec dengan implementasi

**Files:**
- Modify: `docs/superpowers/specs/2026-12-14-weakness-report-design.md`

- [ ] **Step 1: Perbarui empat butir yang menyimpang**

1. Bagian "Digest": batas fase didefinisikan di `src/shared/lib/phase.ts` (bukan `config.ts`), supaya dipakai `puzzles` dan `progress` tanpa dependensi melingkar.
2. `exit.san` = langkah buku sebelum langkah keluar (`ply = san.length + 1`), bukan "sampai ply keluar".
3. Bagian "Opening bermasalah": kelompok per keluarga **dan sisi** (`family|color`); `Weakness` opening memuat `color`.
4. Bagian "Identitas": game dengan hasil `*` (belum selesai) tidak dihitung; laporan menyebutnya bersama "username tidak cocok".

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/specs/2026-12-14-weakness-report-design.md
git commit -m "docs: align weakness report spec with implementation"
```

---

## Self-Review

**Spec coverage**
- Identitas username → Task 2 (`sideOf`, `loadUsernames`, `USER_KEYS`).
- Digest, fase, titik keluar, penyimpanan 200 → Task 1–2.
- Leitner (interval, dedupe FEN, batas 300, seed) → Task 3; seed digest → Task 2 (`ensureDigests`); pencatatan saat simpan → Task 5.
- Logika laporan (fase, opening, batas sampel, ringkasan/tren, maks 5) → Task 4.
- Trainer `stopAt` tanpa mengubah `trainer.ts`, rute `stop` → Task 6.
- `OwnMistakes` antrean Leitner, rute `/puzzle?mode&phase` → Task 7.
- `/laporan`, ekspor/impor gabung, galat ECO, dock kelima → Task 8.
- Galat penyimpanan diabaikan → semua `try/catch` di load/save dan `onSaved` dibungkus `try`.
- Pengujian yang diminta spec → ada di Task 1–5 dan 8 (digest, weakness, leitner, pencarian line, impor valid/rusak).

**Placeholder scan:** tidak ada TBD/TODO; setiap langkah kode berisi kode lengkap. Langkah manual hanya untuk perilaku UI yang tidak diuji (sesuai kebijakan repo).

**Konsistensi tipe:** `Digest`, `Card`, `Weakness`, `Report`, `Phase` dipakai dengan nama dan bentuk yang sama di semua task; `mergeCards`/`addCards`/`isCard`/`isDigest`/`writeDigests` didefinisikan di Task 2–3 sebelum dipakai di Task 5 dan 8; `backup.ts` hanya memakai `loadStats`/`saveStats` yang sudah ada.

**Risiko yang diketahui:** import game lama bisa dilewati bila riwayat lokal penuh dan game itu lebih tua (disengaja, ditulis di `backup.ts`); label opening dengan transposisi tidak dicocokkan oleh `findExitLine` (tombol disembunyikan, temuan tetap tampil).
