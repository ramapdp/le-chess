# Kategori Kesalahan, Latihan per Kategori, dan Bukti Kemajuan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tiap kesalahan di game sendiri diberi jenis (mat, garpu, bidak menggantung, dst.), latihan "Kesalahanku" bisa disaring per jenis, dan laporan menunjukkan jenis yang lemah serta bukti bahwa jenis itu membaik di game nyata.

**Architecture:** Fungsi murni `classifyMistake` di `game-review/lib/mistakeKind.ts` memakai PV yang sudah tersimpan (tanpa engine tambahan). Hasilnya disimpan sebagai `Digest.cats` dan `Card.kind`/`Puzzle.kind` (field opsional, tanpa kenaikan versi skema), diisi ulang dari game penuh yang masih tersimpan. `weakness.ts` mengagregasi per jenis dan membandingkan 10 game terbaru dengan 10 sebelumnya. Dependensi tetap satu arah: `progress → puzzles → game-review`.

**Tech Stack:** React 19, TypeScript, TanStack Router, chess.js 1.4, Vitest.

Spec: `docs/superpowers/specs/2026-12-14-mistake-kinds-design.md`.

## Global Constraints

- Tanpa backend; data di localStorage lewat `Pick<Storage, 'getItem' | 'setItem'>`. Gagal baca/tulis diabaikan diam-diam.
- Tidak ada kunci penyimpanan yang berganti versi: `le-chess:digests:v1` dan `le-chess:leitner:v1` tetap `version: 1`; `cats` dan `kind` opsional. Data dan cadangan lama harus tetap valid.
- 9 kategori, urutan pengecekan tetap: `mat, promosi, garpu, tusukan, serangan-ganda, menggantung, peluang-material, tukar-rugi, posisi`.
- Hanya langkah berlabel `mistake`, `blunder`, `miss` yang diklasifikasi (sama dengan `errors` di digest). `cats` tidak ada = belum diklasifikasi, bukan nol.
- `posisi` tidak pernah jadi kelemahan dan tidak masuk baseline.
- Ambang baru hanya di `PROGRESS` (`progress/lib/config.ts`): `minKindDigests` 10, `minKindCount` 5, `improveRatio` 0,7. Tren: 10 game terbaru vs 10 sebelumnya (`trendWindow`), butuh 20 digest berkategori.
- Tes hanya untuk `lib/` (vitest, `src/**/*.test.ts`), tanpa tes komponen. Teks UI bahasa Indonesia. Tidak ada CSS baru (pakai kelas `panel`, `row`, `chips`). Arah tren tidak boleh bergantung warna: pakai ↓/↑ dan teks.
- Perintah verifikasi: `npx vitest run <path>` dan `npm run typecheck`.

## File Structure

- Modify `src/features/game-review/lib/explain.ts`: ekspor `play`, tambah `mateFacts` dan `hungPiece`; `explainMove` memakainya.
- Create `src/features/game-review/lib/mistakeKind.ts` (+ `mistakeKind.test.ts`): `KINDS`, `Kind`, `KIND_LABEL`, `classifyMistake`, `kindOfMove`.
- Modify `src/features/game-review/index.ts`: ekspor `KINDS`, `KIND_LABEL`, `kindOfMove`, tipe `Kind`.
- Modify `src/features/progress/lib/digest.ts` (+ test): `Digest.cats`, `makeDigest`, `isDigest`, `fillCats`, `ensureDigests`.
- Modify `src/features/puzzles/lib/puzzles.ts` dan `leitner.ts` (+ tes): `Puzzle.kind`, `Card.kind`, `dueCards` dengan objek filter, `mergeCards`, `fillKinds`, `ensureDeck`.
- Modify `src/features/progress/lib/backup.ts` (+ test): gabungan memilih item yang berkategori.
- Modify `src/features/progress/lib/config.ts` dan `weakness.ts` (+ test): kelemahan kategori, tren, "membaik".
- Modify `src/routes/puzzle.tsx`, `src/features/puzzles/components/Puzzles.tsx`, `OwnMistakes.tsx`: filter `kind` dan chip.
- Modify `src/features/progress/components/Laporan.tsx`: kartu kelemahan kategori, "Membaik", rincian.

---

### Task 1: Ekstrak `play`, `mateFacts`, `hungPiece` dari `explain.ts`

Satu definisi untuk logika mat dan bidak menggantung, dipakai `explainMove` dan klasifikator. Tes `explain.test.ts` yang sudah ada menjadi jaring pengaman; tidak ada perilaku yang berubah.

**Files:**
- Modify: `src/features/game-review/lib/explain.ts`
- Test: `src/features/game-review/lib/explain.test.ts` (tanpa perubahan; harus tetap hijau)

**Interfaces:**
- Produces:
  - `play(chess: Chess, uci: string): Move` (kini diekspor)
  - `mateFacts(ply: number, before: PositionEval, after: PositionEval): { mateBefore: number; mateAfter: number }` (positif = pemain yang melangkah memberi mat; 0 = tidak ada mat)
  - `hungPiece(after: PositionEval, fenBefore: string, color: Color): Move | null` (melempar bila garis tak sah)

- [ ] **Step 1: Pastikan tes yang ada hijau sebagai garis dasar**

Run: `npx vitest run src/features/game-review/lib/explain.test.ts`
Expected: 4 passed.

- [ ] **Step 2: Ubah impor dan ekspor `play`**

Di `src/features/game-review/lib/explain.ts`:

Ganti
```ts
import { Chess, type Square } from 'chess.js'
import type { AnalyzedMove, MoveLabel, PositionEval } from '@/shared/types/chess'
```
dengan
```ts
import { Chess, type Move, type Square } from 'chess.js'
import type { AnalyzedMove, Color, MoveLabel, PositionEval } from '@/shared/types/chess'
```

Ganti `function play(chess: Chess, uci: string) {` dengan `export function play(chess: Chess, uci: string) {`.

- [ ] **Step 3: Tambah `mateFacts` dan `hungPiece`**

Sisipkan tepat sebelum komentar `/**\n * Kalimat penjelasan satu langkah` (di atas `explainMove`):

```ts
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
```

- [ ] **Step 4: Pakai keduanya di `explainMove`**

Ganti
```ts
  const color = move.ply % 2 === 1 ? 'w' : 'b'
  const sign = color === 'w' ? 1 : -1
  const b = before.lines[0].eval
  const a = after.lines[0].eval
  const mateBefore = 'mate' in b ? b.mate * sign : 0
  const mateAfter = 'mate' in a ? a.mate * sign : 0
  const bad = BAD.includes(move.label)
```
dengan
```ts
  const color = move.ply % 2 === 1 ? 'w' : 'b'
  const { mateBefore, mateAfter } = mateFacts(move.ply, before, after)
  const b = before.lines[0].eval
  const a = after.lines[0].eval
  const bad = BAD.includes(move.label)
```

Ganti
```ts
      const reply = after.lines[0].pv.slice(0, 2)
      const c = new Chess(after.fen)
      const first = reply.length ? play(c, reply[0]) : null
      if (first?.captured && reply[1]) play(c, reply[1])
      const drop = materialBalance(fenBefore, color) - materialBalance(c.fen(), color)
      if (first?.captured && drop >= 2) out.push(`Meninggalkan ${NAME[first.captured]} di ${first.to} tanpa perlindungan memadai: lawan menangkapnya dengan ${first.san}.`)
```
dengan
```ts
      const hung = hungPiece(after, fenBefore, color)
      if (hung) out.push(`Meninggalkan ${NAME[hung.captured!]} di ${hung.to} tanpa perlindungan memadai: lawan menangkapnya dengan ${hung.san}.`)
```

- [ ] **Step 5: Jalankan tes dan typecheck**

Run: `npx vitest run src/features/game-review/lib/explain.test.ts && npm run typecheck`
Expected: 4 passed; typecheck tanpa error.

- [ ] **Step 6: Commit**

```bash
git add src/features/game-review/lib/explain.ts
git commit -m "refactor: extract play, mateFacts and hungPiece from explainMove"
```

---

### Task 2: Klasifikator `mistakeKind.ts`

Fungsi murni. Semua fixture di bawah sudah dijalankan terhadap kode ini saat perancangan (10 kasus, `tsc` bersih).

**Files:**
- Create: `src/features/game-review/lib/mistakeKind.ts`
- Create: `src/features/game-review/lib/mistakeKind.test.ts`
- Modify: `src/features/game-review/index.ts`

**Interfaces:**
- Consumes: `play`, `mateFacts`, `hungPiece` dari Task 1; `materialBalance` dari `./sacrifice`.
- Produces:
  - `KINDS: readonly ['mat','promosi','garpu','tusukan','serangan-ganda','menggantung','peluang-material','tukar-rugi','posisi']`
  - `type Kind = (typeof KINDS)[number]`
  - `KIND_LABEL: Record<Kind, string>`
  - `classifyMistake(move: AnalyzedMove, before: PositionEval, after: PositionEval, fenBefore: string): Kind`
  - `kindOfMove(r: Pick<ReviewResult, 'fens' | 'evals'>, move: AnalyzedMove): Kind` (pakai `fens[ply-1]`, `evals[ply-1]`, `evals[ply]`; `'posisi'` bila ada yang kurang)

- [ ] **Step 1: Tulis tes yang gagal**

Buat `src/features/game-review/lib/mistakeKind.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { AnalyzedMove, PositionEval } from '@/shared/types/chess'
import { classifyMistake, KIND_LABEL, KINDS, kindOfMove } from './mistakeKind'

const ev = (fen: string, e: PositionEval['lines'][0]['eval'], pv: string[]): PositionEval => ({ fen, lines: [{ eval: e, pv }] })
const mv = (o: Partial<AnalyzedMove>): AnalyzedMove => ({ ply: 1, san: 'x', uci: 'a2a3', eval: { cp: 0 }, best: 'a2a3', label: 'blunder', ...o })
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('classifyMistake', () => {
  it('mat: melewatkan mat dan memberi mat', () => {
    const fb = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
    expect(classifyMistake(mv({ uci: 'g1f1', best: 'a1a8' }), ev(fb, { mate: 1 }, ['a1a8']), ev(fb, { cp: 300 }, []), fb)).toBe('mat')
    expect(classifyMistake(mv({ ply: 2, uci: 'e8d8', best: 'e8f8' }), ev(fb, { cp: 0 }, []), ev(fb, { mate: 2 }, []), fb)).toBe('mat')
  })

  it('promosi: langkah terbaik promosi, langkah yang dimainkan bukan', () => {
    const fb = '8/P6k/8/8/8/8/8/K7 w - - 0 1'
    const fa = '8/P6k/8/8/8/8/8/1K6 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'a1b1', best: 'a7a8q' }), ev(fb, { cp: 900 }, ['a7a8q']), ev(fa, { cp: 0 }, ['h7g7']), fb)).toBe('promosi')
  })

  it('garpu: yang diizinkan, yang terlewat, dan garpu menang atas menggantung', () => {
    const fb = '4k3/8/8/8/8/2n5/6K1/2Q5 w - - 0 1'
    const fa = '4k3/8/8/8/8/2n5/8/2Q3K1 b - - 0 1'
    expect(classifyMistake(mv({ uci: 'g2g1', best: 'c1c3' }), ev(fb, { cp: 300 }, ['c1c3']), ev(fa, { cp: -900 }, ['c3e2']), fb)).toBe('garpu')

    const fm = '2q1k3/8/8/8/2N5/8/8/4K3 w - - 0 1'
    const fm2 = '2q1k3/8/8/8/2N5/8/4K3/8 b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'e1e2', best: 'c4d6' }), ev(fm, { cp: 900 }, ['c4d6']), ev(fm2, { cp: 0 }, ['e8d7']), fm)).toBe('garpu')

    // Kuda hitam menangkap gajah di e2 sambil menggarpu raja dan ratu: menggantung juga benar, tetapi garpu dicek lebih dulu.
    const fb3 = '4k3/8/8/8/8/2n5/4B3/2Q3K1 w - - 0 1'
    const fa3 = '4k3/8/8/8/8/2n5/4B3/2Q3K1 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'g1h1', best: 'e2d3' }), ev(fb3, { cp: 300 }, ['e2d3']), ev(fa3, { cp: -900 }, ['c3e2', 'g1f1']), fb3)).toBe('garpu')
  })

  it('tusukan: benteng memberi skak, benteng lawan di belakang raja', () => {
    const fb = '4k2r/8/8/8/8/8/8/R3K3 w - - 0 1'
    const fa = '4k2r/8/8/8/8/8/4K3/R7 b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'e1e2', best: 'a1a8' }), ev(fb, { cp: 500 }, ['a1a8']), ev(fa, { cp: 0 }, ['e8d8']), fb)).toBe('tusukan')
  })

  it('serangan-ganda: kuda menyerang satu target, serangan tersingkap benteng menyerang target lain', () => {
    const fb = '2r3k1/4q3/8/8/4N3/8/8/4R1K1 w - - 0 1'
    const fa = '2r3k1/4q3/8/8/4N3/8/8/4R2K b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'g1h1', best: 'e4d6' }), ev(fb, { cp: 600 }, ['e4d6']), ev(fa, { cp: 0 }, ['g8h8']), fb)).toBe('serangan-ganda')
  })

  it('menggantung: bidak ditinggal dan langsung ditangkap', () => {
    const fb = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
    const fa = '4k3/8/1p6/R7/8/8/8/4K3 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'a1a5', best: 'a1a8' }), ev(fb, { cp: 400 }, ['a1a8']), ev(fa, { cp: -400 }, ['b6a5', 'e1e2']), fb)).toBe('menggantung')
  })

  it('peluang-material: garis terbaik menang ratu, tidak dimainkan', () => {
    const fb = '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1'
    const fa = '4k3/8/8/3q4/8/8/4K3/3R4 b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'e1e2', best: 'd1d5' }), ev(fb, { cp: 800 }, ['d1d5', 'e8e7']), ev(fa, { cp: 0 }, ['e8e7']), fb)).toBe('peluang-material')
  })

  it('tukar-rugi: balasan pertama bukan tangkapan, tetapi 4 ply kemudian benteng hilang', () => {
    const fb = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
    const fa = '4k3/8/1p6/8/R7/8/8/4K3 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'a1a4', best: 'a1a8' }), ev(fb, { cp: 400 }, ['a1a8', 'e8d7']), ev(fa, { cp: -400 }, ['e8d7', 'a4a5', 'b6a5', 'e1e2']), fb)).toBe('tukar-rugi')
  })

  it('posisi: tanpa taktik dan tanpa kehilangan material', () => {
    const fa = 'rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1'
    expect(classifyMistake(mv({ uci: 'a2a3', best: 'e2e4' }), ev(START, { cp: 30 }, ['e2e4', 'e7e5']), ev(fa, { cp: -20 }, ['e7e5', 'h2h3', 'g8f6', 'h3h4']), START)).toBe('posisi')
  })

  it('FEN atau garis tidak valid jatuh ke posisi, tidak melempar', () => {
    expect(classifyMistake(mv({}), { fen: 'x', lines: [] }, { fen: 'x', lines: [] }, 'x')).toBe('posisi')
  })
})

describe('kindOfMove', () => {
  const fb = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
  it('memakai fens[ply-1], evals[ply-1] dan evals[ply]', () => {
    const r = { fens: [fb], evals: [ev(fb, { mate: 1 }, ['a1a8']), ev(fb, { cp: 300 }, [])] }
    expect(kindOfMove(r, mv({ uci: 'g1f1', best: 'a1a8' }))).toBe('mat')
  })
  it('data kurang jatuh ke posisi', () => {
    expect(kindOfMove({ fens: [fb], evals: [] }, mv({}))).toBe('posisi')
    expect(kindOfMove({ fens: [], evals: [] }, mv({}))).toBe('posisi')
  })
})

describe('KIND_LABEL', () => {
  it('ada nama untuk setiap kategori', () => {
    for (const k of KINDS) expect(KIND_LABEL[k]).toBeTruthy()
  })
})
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/mistakeKind.test.ts`
Expected: FAIL (`Failed to resolve import "./mistakeKind"`).

- [ ] **Step 3: Tulis implementasi**

Buat `src/features/game-review/lib/mistakeKind.ts`:

```ts
import { Chess, type Color as C, type Square } from 'chess.js'
import type { AnalyzedMove, PositionEval } from '@/shared/types/chess'
import { hungPiece, mateFacts, play } from './explain'
import type { ReviewResult } from './review'
import { materialBalance } from './sacrifice'

export const KINDS = ['mat', 'promosi', 'garpu', 'tusukan', 'serangan-ganda', 'menggantung', 'peluang-material', 'tukar-rugi', 'posisi'] as const
export type Kind = (typeof KINDS)[number]

export const KIND_LABEL: Record<Kind, string> = {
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
```

- [ ] **Step 4: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/features/game-review/lib/mistakeKind.test.ts`
Expected: 13 passed.

- [ ] **Step 5: Ekspor dari fitur**

Di `src/features/game-review/index.ts`, tambahkan di bawah baris `export { LABEL_META } from './lib/labelMeta'`:

```ts
export { KIND_LABEL, KINDS, kindOfMove } from './lib/mistakeKind'
export type { Kind } from './lib/mistakeKind'
```

- [ ] **Step 6: Typecheck**

Run: `npm run typecheck`
Expected: tanpa error.

- [ ] **Step 7: Commit**

```bash
git add src/features/game-review/lib/mistakeKind.ts src/features/game-review/lib/mistakeKind.test.ts src/features/game-review/index.ts
git commit -m "feat: classify mistakes into kinds from stored engine lines"
```

---

### Task 3: `Digest.cats` dan pengisian ulang

**Files:**
- Modify: `src/features/progress/lib/digest.ts`
- Test: `src/features/progress/lib/digest.test.ts`

**Interfaces:**
- Consumes: `kindOfMove`, `KINDS`, `Kind` dari `@/features/game-review` (Task 2).
- Produces:
  - `Digest.cats?: Partial<Record<Kind, number>>`
  - `makeDigest` selalu mengisi `cats` (objek, boleh kosong `{}`); jumlah nilainya = jumlah `errors` di tiga `phases`.
  - `fillCats(ds: Digest[], games: SavedGame[], usernames: string[]): Digest[]` (mengembalikan array yang sama bila tak ada perubahan)
  - `ensureDigests` kini juga mengisi `cats` digest lama bila kunci sudah ada.

- [ ] **Step 1: Perluas fixture tes**

Di `src/features/progress/lib/digest.test.ts`:

Ganti
```ts
type Opts = { white?: string; black?: string; result?: string; moves: ReturnType<typeof mv>[]; left?: number | null; endFrom?: number }
```
dengan
```ts
type Opts = {
  white?: string; black?: string; result?: string; moves: ReturnType<typeof mv>[]; left?: number | null; endFrom?: number
  fens?: string[]; evals?: unknown[]
}
```

Ganti
```ts
  const fens = Array.from({ length: n }, (_, i) => (o.endFrom !== undefined && i + 1 >= o.endFrom ? ENDING : START))
```
dengan
```ts
  const fens = o.fens ?? Array.from({ length: n }, (_, i) => (o.endFrom !== undefined && i + 1 >= o.endFrom ? ENDING : START))
```

Ganti
```ts
    result: { fens, evals: [], moves: o.moves,
```
dengan
```ts
    result: { fens, evals: o.evals ?? [], moves: o.moves,
```

Ubah impor di baris atas: `import { DIGEST_KEY, ensureDigests, loadDigests, makeDigest, saveDigest, type Digest } from './digest'` menjadi
`import { DIGEST_KEY, ensureDigests, loadDigests, makeDigest, saveDigest, writeDigests, type Digest } from './digest'`

- [ ] **Step 2: Tulis tes yang gagal**

Tambahkan di akhir `digest.test.ts`:

```ts
describe('cats (jenis kesalahan)', () => {
  const FB = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
  const ev = (fen: string, e: object, pv: string[]) => ({ fen, lines: [{ eval: e, pv }] })
  // Ply 1: miss yang melewatkan mat (-> 'mat'). Ply 3: blunder tanpa evaluasi tersimpan (-> 'posisi').
  const game = (pgn = 'p') =>
    sg({
      moves: [{ ...mv(1, 'miss'), uci: 'g1f1', best: 'a1a8' }, mv(2, 'good'), mv(3, 'blunder')],
      fens: [FB, START, START],
      evals: [ev(FB, { mate: 1 }, ['a1a8']), ev(FB, { cp: 300 }, [])],
    }, pgn)

  it('makeDigest mengisi cats dan jumlahnya sama dengan errors di semua fase', () => {
    const d = makeDigest(game(), ['me'])!
    expect(d.cats).toEqual({ mat: 1, posisi: 1 })
    const errors = d.phases.opening.errors + d.phases.middle.errors + d.phases.end.errors
    expect(Object.values(d.cats!).reduce((a, b) => a + b, 0)).toBe(errors)
  })

  it('game tanpa kesalahan: cats objek kosong, bukan undefined', () => {
    expect(makeDigest(sg({ moves: run(4) }), ['me'])!.cats).toEqual({})
  })

  it('ensureDigests mengisi cats digest lama dari game yang masih tersimpan', () => {
    const kv = mem()
    const old = { ...makeDigest(game(), ['me'])!, cats: undefined }
    writeDigests(kv, [old])
    expect(loadDigests(kv)[0].cats).toBeUndefined()
    ensureDigests(kv, [game()], ['me'])
    expect(loadDigests(kv)[0].cats).toEqual({ mat: 1, posisi: 1 })
  })

  it('digest lama yang game penuhnya sudah terbuang dibiarkan tanpa cats', () => {
    const kv = mem()
    writeDigests(kv, [{ ...makeDigest(game(), ['me'])!, cats: undefined }])
    ensureDigests(kv, [], ['me'])
    expect(loadDigests(kv)[0].cats).toBeUndefined()
  })

  it('cats yang bentuknya salah membuat digest ditolak saat dibaca', () => {
    const kv = mem()
    const good = makeDigest(game(), ['me'])!
    kv.setItem(DIGEST_KEY, JSON.stringify({ version: 1, items: [{ ...good, key: 'bad1', cats: { garpu: 'x' } }, { ...good, key: 'bad2', cats: { bukan: 1 } }, good] }))
    expect(loadDigests(kv).map((d) => d.key)).toEqual([good.key])
  })
})
```

- [ ] **Step 3: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/progress/lib/digest.test.ts`
Expected: FAIL pada blok `cats` (`cats` bernilai `undefined`).

- [ ] **Step 4: Implementasi di `digest.ts`**

Ganti baris impor pertama
```ts
import type { SavedGame } from '@/features/game-review'
```
dengan
```ts
import { KINDS, kindOfMove, type Kind, type SavedGame } from '@/features/game-review'
```

Di tipe `Digest`, setelah baris `phases: Record<Phase, PhaseStat>` tambahkan:
```ts
  /** Jumlah kesalahan pemain per jenis di game ini. Tidak ada = belum diklasifikasi (bukan nol). */
  cats?: Partial<Record<Kind, number>>
```

Di `makeDigest`, ganti
```ts
  for (const m of moves) {
    if (sideOfPly(m.ply) !== color) continue
    const fen = fens[m.ply - 1]
    if (!fen) continue
    const s = phases[phaseOf(fen, m.ply)]
    s.moves++
    if (ERRORS.has(m.label)) s.errors++
  }
```
dengan
```ts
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
```

Di objek yang dikembalikan `makeDigest`, tambahkan `cats,` setelah `phases,`:
```ts
    phases,
    cats,
    exit,
```

Ganti `isDigest` dengan:
```ts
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
```

Ganti `ensureDigests` dengan (tambahkan `fillCats` di atasnya):
```ts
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
```
(Hapus `ensureDigests` lama; fungsi baru menggantikannya sepenuhnya.)

- [ ] **Step 5: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/features/progress/lib/digest.test.ts`
Expected: semua lolos (tes lama dan 5 tes baru).

- [ ] **Step 6: Typecheck dan tes terkait**

Run: `npm run typecheck && npx vitest run src/features/progress`
Expected: tanpa error; semua lolos (termasuk `record.test.ts` dan `backup.test.ts`, yang fixture-nya tak punya `evals` sehingga kesalahan jatuh ke `posisi`).

- [ ] **Step 7: Commit**

```bash
git add src/features/progress/lib/digest.ts src/features/progress/lib/digest.test.ts
git commit -m "feat: record mistake kinds per digest and backfill old digests"
```

---

### Task 4: `Puzzle.kind`, `Card.kind`, filter `dueCards`, pengisian ulang kartu

**Files:**
- Modify: `src/features/puzzles/lib/puzzles.ts`
- Modify: `src/features/puzzles/lib/leitner.ts`
- Test: `src/features/puzzles/lib/puzzles.test.ts`, `src/features/puzzles/lib/leitner.test.ts`

**Interfaces:**
- Consumes: `kindOfMove`, `KINDS`, `Kind` dari `@/features/game-review`.
- Produces:
  - `Puzzle.kind?: Kind`, `Card.kind?: Kind`
  - `dueCards(deck: Card[], now: number, filter?: { phase?: Phase; kind?: Kind }): Card[]` (**parameter ketiga berubah dari `Phase` menjadi objek**)
  - `mergeCards` melengkapi `kind` kartu lokal yang belum punya dari kartu masuk berFEN sama
  - `fillKinds(deck: Card[], games: SavedGame[]): Card[]` (array yang sama bila tak ada perubahan)
  - `ensureDeck` juga mengisi `kind` kartu lama bila kunci sudah ada
  - `isCard` menolak `kind` yang bukan anggota `KINDS`

- [ ] **Step 1: Tulis tes yang gagal di `puzzles.test.ts`**

Tambahkan tes ini di akhir `src/features/puzzles/lib/puzzles.test.ts`:

```ts
test('puzzlesFrom mengisi kind lewat klasifikator; posisi bila data tak mendukung', () => {
  const g = { id: 'g', result: {
    fens: [start],
    evals: [ev(['e2e4', 'e7e5', 'g1f3']), ev(['e2e4'])],
    moves: [mv(1, 'blunder', 'a2a3', 'e2e4')],
  } } as unknown as SavedGame
  expect(puzzlesFrom([g])[0].kind).toBe('posisi')
})
```

- [ ] **Step 2: Tulis tes yang gagal di `leitner.test.ts`**

Di `src/features/puzzles/lib/leitner.test.ts`:

Ubah impor `from './leitner'` menjadi
```ts
import {
  addCards, DAY_MS, DECK_KEY, dueCards, ensureDeck, fillKinds, grade, loadDeck, MAX_CARDS, mergeCards, nextDue, saveDeck, type Card,
} from './leitner'
```

Ganti dua panggilan filter fase di blok `dueCards / nextDue`:
```ts
    expect(dueCards(deck, NOW, 'end').map((c) => c.id)).toEqual(['endgame'])
    expect(dueCards(deck, NOW, 'opening').map((c) => c.id)).toEqual(['early', 'late'])
```
dengan
```ts
    expect(dueCards(deck, NOW, { phase: 'end' }).map((c) => c.id)).toEqual(['endgame'])
    expect(dueCards(deck, NOW, { phase: 'opening' }).map((c) => c.id)).toEqual(['early', 'late'])
```

Tambahkan di dalam blok `describe('dueCards / nextDue', ...)`, sebelum tes `nextDue`:

```ts
  it('bisa disaring per kategori, dan bersama fase; kartu tanpa kind tidak lolos filter kategori', () => {
    const kd = [
      card({ id: 'a', kind: 'garpu', due: NOW }),
      card({ id: 'b', kind: 'mat', due: NOW }),
      card({ id: 'c', due: NOW }),
      card({ id: 'd', kind: 'garpu', fen: ENDING, ply: 40, due: NOW }),
    ]
    expect(dueCards(kd, NOW, { kind: 'garpu' }).map((c) => c.id).sort()).toEqual(['a', 'd'])
    expect(dueCards(kd, NOW, { kind: 'garpu', phase: 'end' }).map((c) => c.id)).toEqual(['d'])
    expect(dueCards(kd, NOW).map((c) => c.id)).toHaveLength(4)
  })
```

Tambahkan blok baru di akhir file:

```ts
describe('kind pada kartu', () => {
  const FB = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
  const gameWithMate = {
    id: 'g',
    result: {
      fens: [FB],
      evals: [
        { fen: FB, lines: [{ eval: { mate: 1 }, pv: ['a1a8'] }] },
        { fen: FB, lines: [{ eval: { cp: 300 }, pv: [] }] },
      ],
      moves: [{ ply: 1, san: 'Kf1', uci: 'g1f1', best: 'a1a8', label: 'miss', eval: { cp: 300 } }],
    },
  } as unknown as SavedGame

  it('addCards menyalin kind dari puzzle', () => {
    const deck = addCards([], [{ ...puzzle('A'), kind: 'garpu' }], NOW)
    expect(deck[0].kind).toBe('garpu')
  })

  it('mergeCards melengkapi kind kartu lokal yang belum punya, tidak menimpa yang sudah ada', () => {
    const local = [card({ id: 'a', fen: 'A' }), card({ id: 'b', fen: 'B', kind: 'mat' })]
    const out = mergeCards(local, [card({ id: 'x', fen: 'A', kind: 'garpu' }), card({ id: 'y', fen: 'B', kind: 'garpu' })])
    expect(out.map((c) => [c.fen, c.kind])).toEqual([['A', 'garpu'], ['B', 'mat']])
  })

  it('fillKinds mengisi kartu lama dari game yang masih tersimpan; sisanya dibiarkan', () => {
    const deck = [card({ id: 'g:1', ply: 1 }), card({ id: 'hilang:1', ply: 1 }), card({ id: 'g:1x', ply: 9, kind: 'garpu' })]
    const out = fillKinds(deck, [gameWithMate])
    expect(out.map((c) => c.kind)).toEqual(['mat', undefined, 'garpu'])
    expect(fillKinds(out, [gameWithMate])).toBe(out) // tak ada perubahan: array yang sama
  })

  it('ensureDeck melengkapi kind kartu lama bila kunci sudah ada', () => {
    const kv = mem()
    saveDeck(kv, [card({ id: 'g:1', ply: 1 })])
    ensureDeck(kv, [gameWithMate], NOW)
    expect(loadDeck(kv)[0].kind).toBe('mat')
  })

  it('kind yang bukan anggota KINDS membuat kartu ditolak saat dibaca', () => {
    const kv = mem()
    kv.setItem(DECK_KEY, JSON.stringify({ version: 1, items: [card({ id: 'ok', kind: 'garpu' }), { ...card({ id: 'bad' }), kind: 'ngawur' }] }))
    expect(loadDeck(kv).map((c) => c.id)).toEqual(['ok'])
  })
})
```

- [ ] **Step 3: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/puzzles`
Expected: FAIL (`fillKinds` tidak ada; filter objek belum ada; `kind` undefined).

- [ ] **Step 4: Implementasi `puzzles.ts`**

Ganti impor
```ts
import { moveLoss, type SavedGame } from '@/features/game-review'
```
dengan
```ts
import { kindOfMove, moveLoss, type Kind, type SavedGame } from '@/features/game-review'
```

Di tipe `Puzzle`, ganti baris
```ts
  san?: string; gameId?: string; ply?: number; themes?: string[]
```
dengan
```ts
  san?: string; gameId?: string; ply?: number; themes?: string[]
  /** Jenis kesalahan (hanya sumber 'game'). */
  kind?: Kind
```

Di `puzzlesFrom`, ganti baris `out.push({ id: ...` dengan:
```ts
      out.push({
        id: `${g.id}:${m.ply}`, fen, line, color, source: 'game', san: m.san, gameId: g.id, ply: m.ply,
        rating: puzzleRating(moveLoss(top.eval, m.eval, color)), kind: kindOfMove(g.result, m),
      })
```

- [ ] **Step 5: Implementasi `leitner.ts`**

Ganti impor
```ts
import type { SavedGame } from '@/features/game-review'
```
dengan
```ts
import { KINDS, kindOfMove, type Kind, type SavedGame } from '@/features/game-review'
```

Di tipe `Card`, ganti
```ts
  ply: number
  level: Level
```
dengan
```ts
  ply: number
  /** Jenis kesalahan; kosong bila belum diklasifikasi. */
  kind?: Kind
  level: Level
```

Ganti `cardFrom` dan `toPuzzle`:
```ts
export const cardFrom = (p: Puzzle, now: number): Card => ({
  id: p.id, fen: p.fen, line: p.line, color: p.color, rating: p.rating, san: p.san, ply: p.ply ?? 0, kind: p.kind, level: 0, due: now,
})

export const toPuzzle = (c: Card): Puzzle => ({
  id: c.id, fen: c.fen, line: c.line, color: c.color, rating: c.rating, san: c.san, ply: c.ply, kind: c.kind, source: 'game',
})
```

Ganti `mergeCards`:
```ts
/**
 * Menambah kartu yang FEN-nya belum ada; FEN yang sudah ada hanya dilengkapi `kind`-nya bila belum punya.
 * Di atas batas, yang dibuang: level tertinggi lalu jatuh tempo terjauh.
 */
export function mergeCards(deck: Card[], extra: Card[]): Card[] {
  const all = [...deck]
  const at = new Map(all.map((c, i) => [c.fen, i]))
  for (const c of extra) {
    const i = at.get(c.fen)
    if (i === undefined) {
      at.set(c.fen, all.length)
      all.push(c)
    } else if (!all[i].kind && c.kind) {
      all[i] = { ...all[i], kind: c.kind }
    }
  }
  return all.length <= MAX_CARDS ? all : [...all].sort((a, b) => a.level - b.level || a.due - b.due).slice(0, MAX_CARDS)
}
```

Ganti `dueCards`:
```ts
export function dueCards(deck: Card[], now: number, filter: { phase?: Phase; kind?: Kind } = {}): Card[] {
  return deck
    .filter((c) =>
      c.due <= now &&
      (!filter.phase || phaseOf(c.fen, c.ply) === filter.phase) &&
      (!filter.kind || c.kind === filter.kind))
    .sort((a, b) => a.due - b.due)
}
```

Di `isCard`, ganti baris
```ts
    typeof x.due === 'number' && [0, 1, 2, 3, 4].includes(x.level)
```
dengan
```ts
    typeof x.due === 'number' && [0, 1, 2, 3, 4].includes(x.level) && (x.kind === undefined || KINDS.includes(x.kind))
```

Ganti `ensureDeck` (tambahkan `fillKinds` di atasnya):
```ts
/** Mengisi `kind` kartu lama dari game penuh yang masih tersimpan (id kartu = `gameId:ply`). Array yang sama bila tak ada perubahan. */
export function fillKinds(deck: Card[], games: SavedGame[]): Card[] {
  const byId = new Map(games.map((g) => [g.id, g]))
  let changed = false
  const out = deck.map((c) => {
    if (c.kind) return c
    const g = byId.get(c.id.slice(0, c.id.lastIndexOf(':')))
    const m = g?.result.moves.find((x) => x.ply === c.ply)
    if (!g || !m) return c
    changed = true
    return { ...c, kind: kindOfMove(g.result, m) }
  })
  return changed ? out : deck
}

/**
 * Pemakaian pertama: isi dari game yang masih tersimpan. Tidak menulis bila belum ada puzzle, supaya dicoba lagi nanti.
 * Bila kunci sudah ada: lengkapi `kind` kartu lama.
 */
export function ensureDeck(kv: KV, games: SavedGame[], now: number): void {
  let exists: boolean
  try {
    exists = kv.getItem(DECK_KEY) !== null
  } catch {
    return
  }
  if (exists) {
    const deck = loadDeck(kv)
    const filled = fillKinds(deck, games)
    if (filled !== deck) saveDeck(kv, filled)
    return
  }
  const deck = addCards([], puzzlesFrom(games), now)
  if (deck.length) saveDeck(kv, deck)
}
```
(Hapus `ensureDeck` lama.)

- [ ] **Step 6: Ekspor `fillKinds` (opsional untuk konsumen lain)**

Di `src/features/puzzles/index.ts`, ubah baris ekspor leitner menjadi:
```ts
export { addCards, DECK_KEY, dueCards, ensureDeck, fillKinds, isCard, loadDeck, mergeCards, saveDeck } from './lib/leitner'
```

- [ ] **Step 7: Perbarui satu-satunya pemanggil `dueCards`**

Di `src/features/puzzles/components/OwnMistakes.tsx`, ganti
```ts
    setQueue(dueCards(d, now, phase).map((c) => c.id))
```
dengan
```ts
    setQueue(dueCards(d, now, { phase }).map((c) => c.id))
```
(Task 7 menulis ulang berkas ini; langkah ini menjaga typecheck tetap hijau di antara dua task.)

- [ ] **Step 8: Jalankan tes dan typecheck**

Run: `npx vitest run src/features/puzzles src/features/progress && npm run typecheck`
Expected: semua lolos; tanpa error tipe.

- [ ] **Step 9: Commit**

```bash
git add src/features/puzzles
git commit -m "feat: carry mistake kind on puzzles and Leitner cards with kind filter"
```

---

### Task 5: Cadangan menggabungkan item yang berkategori

**Files:**
- Modify: `src/features/progress/lib/backup.ts`
- Test: `src/features/progress/lib/backup.test.ts`

**Interfaces:**
- Consumes: `Digest.cats` (Task 3), `mergeCards` dengan `kind` (Task 4).
- Produces: `importBackup` yang untuk kunci digest sama memilih versi yang punya `cats` bila lokal belum punya; kartu berFEN sama dilengkapi `kind`-nya.

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan di dalam `describe('cadangan', ...)` di `backup.test.ts`, sebelum penutup `})` terakhir:

```ts
  it('gabungan memilih item yang punya kategori; cadangan lama tanpa kategori tetap valid', () => {
    const kv = filled() // lokal: digest d1 dan kartu 'F' tanpa kategori
    const incoming = {
      ...exportBackup(filled()),
      digests: [{ ...digest('d1'), cats: { garpu: 2 } }],
      deck: [{ ...card, kind: 'garpu' as const }],
    }
    expect(importBackup(kv, JSON.stringify(incoming))).toMatchObject({ ok: true })
    expect(loadDigests(kv).find((d) => d.key === 'd1')?.cats).toEqual({ garpu: 2 })
    expect(loadDeck(kv)[0].kind).toBe('garpu')

    // Sebaliknya: lokal sudah berkategori, cadangan lama tanpa kategori tidak menimpanya.
    importBackup(kv, JSON.stringify(exportBackup(filled())))
    expect(loadDigests(kv).find((d) => d.key === 'd1')?.cats).toEqual({ garpu: 2 })
    expect(loadDeck(kv)[0].kind).toBe('garpu')
  })
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/progress/lib/backup.test.ts`
Expected: FAIL (`cats` masih `undefined`; digest lokal dipertahankan).

- [ ] **Step 3: Implementasi**

Di `backup.ts`, ganti
```ts
  const byKey = new Map(loadDigests(kv).map((d) => [d.key, d]))
  for (const d of digests) if (!byKey.has(d.key)) byKey.set(d.key, d)
```
dengan
```ts
  const byKey = new Map(loadDigests(kv).map((d) => [d.key, d]))
  for (const d of digests) {
    const cur = byKey.get(d.key)
    if (!cur || (!cur.cats && d.cats)) byKey.set(d.key, d)
  }
```

Ganti komentar di atas `importBackup`:
```ts
/** Menggabungkan, bukan menimpa: kunci yang sama dipertahankan dari data lokal. */
```
dengan
```ts
/** Menggabungkan, bukan menimpa: kunci yang sama dipertahankan dari data lokal, kecuali data lokal belum berkategori. */
```

- [ ] **Step 4: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/features/progress/lib/backup.test.ts`
Expected: semua lolos.

- [ ] **Step 5: Commit**

```bash
git add src/features/progress/lib/backup.ts src/features/progress/lib/backup.test.ts
git commit -m "feat: backup import prefers items that carry a mistake kind"
```

---

### Task 6: Kelemahan kategori, tren, dan "membaik" di `buildReport`

**Files:**
- Modify: `src/features/progress/lib/config.ts`
- Modify: `src/features/progress/lib/weakness.ts`
- Test: `src/features/progress/lib/weakness.test.ts`

**Interfaces:**
- Consumes: `Digest.cats` (Task 3), `KINDS`, `Kind` dari `@/features/game-review`.
- Produces:
  - `PROGRESS.minKindDigests = 10`, `PROGRESS.minKindCount = 5`, `PROGRESS.improveRatio = 0.7`
  - `type KindTrend = { recent: number; before: number }`
  - `type KindStat = { kind: Kind; count: number; rate: number; trend: KindTrend | null }`
  - `Weakness` mendapat anggota `{ kind: 'mistake'; mistake: Kind; rate: number; baseline: number; count: number; trend: KindTrend | null; impact: number }`
  - `Report` mendapat `kindNeed: number`, `kinds: KindStat[]`, `improved: KindStat[]`

- [ ] **Step 1: Tulis tes yang gagal**

Di `weakness.test.ts`, tambahkan di akhir file:

```ts
describe('buildReport: kategori kesalahan', () => {
  // 50 langkah per game; errors di phases tidak dipakai kategori, hanya cats.
  const dc = (cats: Digest['cats']): Digest => dg({ phases: phases([10, 0], [30, 0], [10, 0]), cats })
  const many = (n: number, cats: Digest['cats']) => Array.from({ length: n }, () => dc(cats))
  const kindWeak = (r: ReturnType<typeof buildReport>) => r.weaknesses.filter((w) => w.kind === 'mistake')

  it('kurang dari 10 digest berkategori: ditahan, kindNeed = sisanya, digest tanpa cats diabaikan', () => {
    const r = buildReport([...many(4, { garpu: 3 }), ...Array.from({ length: 6 }, () => dg())])
    expect(r.need).toBe(0)
    expect(r.kindNeed).toBe(6)
    expect(r.kinds).toEqual([])
    expect(kindWeak(r)).toEqual([])
  })

  it('menandai kategori dengan tingkat >= 1,5x rata-rata kategori dan cukup kejadian', () => {
    const r = buildReport(many(10, { garpu: 2 })) // 20 garpu / 500 langkah = 4%; baseline = 20 / (8 x 500)
    expect(r.kindNeed).toBe(0)
    const w = kindWeak(r)
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ kind: 'mistake', mistake: 'garpu', count: 20, trend: null })
    if (w[0].kind === 'mistake') {
      expect(w[0].rate).toBeCloseTo(0.04, 5)
      expect(w[0].baseline).toBeCloseTo(0.005, 5)
      expect(w[0].impact).toBeCloseTo((0.04 - 0.005) * 500, 5)
    }
  })

  it('kurang dari 5 kejadian: tidak ditandai', () => {
    expect(kindWeak(buildReport([...many(1, { garpu: 4 }), ...many(9, {})]))).toEqual([])
  })

  it('posisi tidak pernah jadi kelemahan dan tidak masuk baseline, tetapi muncul di rincian', () => {
    const r = buildReport(many(10, { posisi: 5 }))
    expect(kindWeak(r)).toEqual([])
    expect(r.kinds.find((k) => k.kind === 'posisi')).toMatchObject({ count: 50 })
  })

  it('rincian memuat semua 9 kategori dengan jumlah dan tingkat', () => {
    const r = buildReport(many(10, { mat: 1 }))
    expect(r.kinds).toHaveLength(9)
    expect(r.kinds.find((k) => k.kind === 'mat')).toMatchObject({ count: 10 })
    expect(r.kinds.find((k) => k.kind === 'garpu')).toMatchObject({ count: 0, rate: 0 })
  })

  it('tren dihitung bila >= 20 digest berkategori, null bila kurang', () => {
    expect(buildReport(many(19, { mat: 1 })).kinds.every((k) => k.trend === null)).toBe(true)
    const r = buildReport(many(20, { mat: 1 }))
    expect(r.kinds.find((k) => k.kind === 'mat')!.trend).toEqual({ recent: 0.02, before: 0.02 })
  })

  it('kategori yang lemah di 10 game lama lalu membaik pindah ke "membaik", bukan kelemahan', () => {
    const old = many(10, { garpu: 2 }) // dibuat lebih dulu = playedAt lebih kecil
    const recent = many(10, {})
    const r = buildReport([...old, ...recent])
    expect(r.improved.map((s) => s.kind)).toEqual(['garpu'])
    expect(r.improved[0].trend).toEqual({ recent: 0, before: 0.04 })
    expect(kindWeak(r)).toEqual([])
  })

  it('kategori yang masih lemah di game terbaru tetap kelemahan, dengan tren', () => {
    const r = buildReport([...many(10, { garpu: 2 }), ...many(10, { garpu: 2 })])
    expect(r.improved).toEqual([])
    const w = kindWeak(r)
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ mistake: 'garpu', trend: { recent: 0.04, before: 0.04 } })
  })

  it('beberapa kategori lemah diurutkan menurut dampak (terbesar dulu)', () => {
    // 30 garpu + 50 menggantung dari 500 langkah: baseline 80 / (8 x 500) = 2%; garpu 6%, menggantung 10%.
    const r = buildReport(many(10, { garpu: 3, menggantung: 5 }))
    expect(kindWeak(r).map((w) => (w.kind === 'mistake' ? w.mistake : ''))).toEqual(['menggantung', 'garpu'])
    expect(r.weaknesses.map((x) => x.impact)).toEqual([...r.weaknesses.map((x) => x.impact)].sort((a, b) => b - a))
  })
})
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/progress/lib/weakness.test.ts`
Expected: FAIL (`kindNeed`/`kinds` tidak ada).

- [ ] **Step 3: Tambah ambang di `config.ts`**

Di `src/features/progress/lib/config.ts`, tambahkan sebelum `} as const`:

```ts
  /** Digest berkategori minimal sebelum kelemahan kategori dihitung. */
  minKindDigests: 10,
  /** Kesalahan minimal dalam satu kategori agar bisa disebut lemah. */
  minKindCount: 5,
  /** Kategori "membaik" bila tingkat terbaru <= improveRatio x tingkat sebelumnya. */
  improveRatio: 0.7,
```

- [ ] **Step 4: Implementasi di `weakness.ts`**

Tambahkan impor di bagian atas, setelah impor `@/features/opening-trainer`:
```ts
import { KINDS, type Kind } from '@/features/game-review'
```

Ganti
```ts
export type Weakness =
  | { kind: 'phase'; phase: Phase; rate: number; baseline: number; moves: number; impact: number }
```
dengan
```ts
export type KindTrend = { recent: number; before: number }
export type KindStat = { kind: Kind; count: number; rate: number; trend: KindTrend | null }

export type Weakness =
  | { kind: 'phase'; phase: Phase; rate: number; baseline: number; moves: number; impact: number }
  | { kind: 'mistake'; mistake: Kind; rate: number; baseline: number; count: number; trend: KindTrend | null; impact: number }
```

Di tipe `Report`, ganti
```ts
  weaknesses: Weakness[]
}
```
dengan
```ts
  weaknesses: Weakness[]
  /** Berapa digest berkategori lagi sampai analisis kategori bermakna (0 = cukup). */
  kindNeed: number
  /** Semua kategori beserta jumlah dan tingkatnya; kosong sampai `kindNeed` = 0. */
  kinds: KindStat[]
  /** Kategori yang tadinya lemah dan kini membaik (bukan lagi kelemahan). */
  improved: KindStat[]
}
```

Sisipkan sebelum `export function buildReport(digests: Digest[]): Report {`:

```ts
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

```

Di `buildReport`, ganti
```ts
  const base = { games, accuracy: meanAccuracy(digests), trend: recent !== null && before !== null ? recent - before : null }
```
dengan
```ts
  const base = {
    games, accuracy: meanAccuracy(digests), trend: recent !== null && before !== null ? recent - before : null,
    kindNeed: 0, kinds: [] as KindStat[], improved: [] as KindStat[],
  }
```

Ganti baris penutup fungsi
```ts
  return { ...base, need: 0, weaknesses: out.sort((a, b) => b.impact - a.impact).slice(0, PROGRESS.maxItems) }
```
dengan
```ts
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
```

- [ ] **Step 5: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/features/progress/lib/weakness.test.ts`
Expected: semua lolos (tes lama dan 9 tes baru).

Bila tes "batas total temuan tetap 5" gagal karena urutan dampak: cek bahwa `menggantung: 4` memang kategori ber-`rate` tertinggi (4 per game x 10 / 500 = 8%), sehingga dampaknya terbesar. Jangan melonggarkan asersi; perbaiki fixture bila salah hitung.

- [ ] **Step 6: Typecheck**

Run: `npm run typecheck`
Expected: error tipe di `Laporan.tsx` (`Item` tidak menangani `kind: 'mistake'`) adalah **diharapkan** dan diperbaiki di Task 8. Tidak boleh ada error lain. Jika ada error selain itu, perbaiki dulu.

- [ ] **Step 7: Commit**

```bash
git add src/features/progress/lib/config.ts src/features/progress/lib/weakness.ts src/features/progress/lib/weakness.test.ts
git commit -m "feat: report weak mistake kinds with trend and improvement"
```

> Catatan: commit ini meninggalkan satu error typecheck di `Laporan.tsx` sampai Task 8. Jika task dikerjakan oleh agen terpisah yang menjalankan typecheck, gabungkan Task 6 dan Task 8 menjadi satu commit atau kerjakan Task 8 segera sesudahnya.

---

### Task 7: Filter `kind` di rute, `Puzzles`, dan chip di `OwnMistakes`

Komponen UI tidak punya tes unit (pola repo); verifikasi lewat typecheck dan pemeriksaan manual di Task 9.

**Files:**
- Modify: `src/routes/puzzle.tsx`
- Modify: `src/features/puzzles/components/Puzzles.tsx`
- Modify: `src/features/puzzles/components/OwnMistakes.tsx`

**Interfaces:**
- Consumes: `KINDS`, `KIND_LABEL`, `Kind` dari `@/features/game-review`; `dueCards(deck, now, { phase, kind })` (Task 4); `Card.kind`.
- Produces: URL `/puzzle?mode=own&kind=<Kind>` (juga bersama `phase`); `Puzzles` dan `OwnMistakes` menerima prop `kind?: Kind`.

- [ ] **Step 1: Rute**

Ganti seluruh isi `src/routes/puzzle.tsx`:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { KINDS, type Kind } from '@/features/game-review'
import { Puzzles } from '@/features/puzzles'
import { PHASES, type Phase } from '@/shared/lib/phase'

type Search = { mode?: 'rated' | 'rush' | 'own'; phase?: Phase; kind?: Kind }

export const Route = createFileRoute('/puzzle')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    mode: s.mode === 'rated' || s.mode === 'rush' || s.mode === 'own' ? s.mode : undefined,
    phase: PHASES.find((p) => p === s.phase),
    kind: KINDS.find((k) => k === s.kind),
  }),
  component: PuzzleRoute,
})

function PuzzleRoute() {
  const { mode, phase, kind } = Route.useSearch()
  // key: tautan dari laporan atau chip harus memulai ulang sesi walau halaman sudah terbuka.
  return <Puzzles key={`${mode}-${phase}-${kind}`} mode={mode} phase={phase} kind={kind} />
}
```

- [ ] **Step 2: `Puzzles.tsx`**

Ganti
```tsx
import type { Phase } from '@/shared/lib/phase'
```
dengan
```tsx
import type { Kind } from '@/features/game-review'
import type { Phase } from '@/shared/lib/phase'
```

Ganti
```tsx
export function Puzzles({ mode: initial, phase }: { mode?: Mode; phase?: Phase }) {
```
dengan
```tsx
export function Puzzles({ mode: initial, phase, kind }: { mode?: Mode; phase?: Phase; kind?: Kind }) {
```

Ganti
```tsx
      {mode === 'own' ? <OwnMistakes phase={phase} />
```
dengan
```tsx
      {mode === 'own' ? <OwnMistakes phase={phase} kind={kind} />
```

- [ ] **Step 3: Tulis ulang `OwnMistakes.tsx`**

Ganti seluruh isi `src/features/puzzles/components/OwnMistakes.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, KIND_LABEL, KINDS, listGames, type Kind } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'
import { PHASE_LABEL, type Phase } from '@/shared/lib/phase'
import { DAY_MS, dueCards, ensureDeck, grade, loadDeck, nextDue, saveDeck, toPuzzle, type Card } from '../lib/leitner'
import { applyResult, loadStats, saveStats, START_STATS } from '../lib/puzzles'
import { Solver } from './Solver'
import { StatsPanel } from './StatsPanel'

/** Chip "Semua" + satu per kategori yang punya kartu, dengan jumlah kartu jatuh tempo. Memilih chip mengubah URL. */
function KindChips({ deck, phase, kind }: { deck: Card[]; phase?: Phase; kind?: Kind }) {
  const kinds = KINDS.filter((k) => deck.some((c) => c.kind === k))
  if (!kinds.length) return null
  const due = dueCards(deck, Date.now(), { phase })
  return (
    <nav className="chips" aria-label="Kategori kesalahan">
      <Button asChild variant={kind ? 'outline' : 'default'} aria-current={kind ? undefined : 'true'}>
        <Link to="/puzzle" search={{ mode: 'own', phase }}>Semua</Link>
      </Button>
      {kinds.map((k) => (
        <Button key={k} asChild variant={kind === k ? 'default' : 'outline'} aria-current={kind === k ? 'true' : undefined}>
          <Link to="/puzzle" search={{ mode: 'own', phase, kind: k }}>{KIND_LABEL[k]} · {due.filter((c) => c.kind === k).length}</Link>
        </Button>
      ))}
    </nav>
  )
}

/** Puzzle dari langkah salah di game yang sudah kamu review, dijadwalkan ulang dengan kotak Leitner. */
export function OwnMistakes({ phase, kind }: { phase?: Phase; kind?: Kind }) {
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
    setQueue(dueCards(d, now, { phase, kind }).map((c) => c.id))
    setStats(loadStats(kv, 'game'))
    setI(0)
  }, [phase, kind])

  if (deck === null) return null
  const card = deck.find((c) => c.id === queue[i])
  if (!card) {
    const upcoming = nextDue(deck, Date.now())
    const days = upcoming === null ? null : Math.max(1, Math.ceil((upcoming - Date.now()) / DAY_MS))
    const scope = `${phase ? ` di fase ${PHASE_LABEL[phase].toLowerCase()}` : ''}${kind ? ` kategori ${KIND_LABEL[kind].toLowerCase()}` : ''}`
    const title = deck.length === 0
      ? 'Belum ada puzzle.'
      : queue.length === 0
        ? `Tidak ada puzzle jatuh tempo${scope}.`
        : 'Semua puzzle hari ini selesai.'
    return (
      <>
        <KindChips deck={deck} phase={phase} kind={kind} />
        <div className="panel">
          <p>
            <strong>{title}</strong>{' '}
            {deck.length === 0 ? 'Puzzle dibuat dari langkah salah di game yang sudah kamu review.' : days ? `Berikutnya ${days} hari lagi.` : ''}
          </p>
          <div className="row">
            <Button asChild><Link to="/review">Review game</Link></Button>
            {phase && <Button asChild variant="outline"><Link to="/puzzle" search={{ mode: 'own', kind }}>Semua fase</Link></Button>}
            {kind && <Button asChild variant="outline"><Link to="/puzzle" search={{ mode: 'own', phase }}>Semua kategori</Link></Button>}
          </div>
        </div>
      </>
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
      top={
        <>
          <KindChips deck={deck} phase={phase} kind={kind} />
          <StatsPanel stats={stats} />
          <p>Puzzle {i + 1} dari {queue.length}{phase ? ` · ${PHASE_LABEL[phase]}` : ''}{kind ? ` · ${KIND_LABEL[kind]}` : ''}</p>
        </>
      }
      onScore={onScore}
      onNext={() => setI(i + 1)}
      nextLabel={i + 1 < queue.length ? 'Puzzle berikutnya' : 'Selesai'}
    />
  )
}
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: tidak ada error baru dari berkas Task 7. (Error `Laporan.tsx` dari Task 6 mungkin masih ada sampai Task 8.)

- [ ] **Step 5: Jalankan seluruh tes**

Run: `npm test`
Expected: semua lolos.

- [ ] **Step 6: Commit**

```bash
git add src/routes/puzzle.tsx src/features/puzzles/components/Puzzles.tsx src/features/puzzles/components/OwnMistakes.tsx
git commit -m "feat: filter own-mistake puzzles by kind with chips"
```

---

### Task 8: Laporan menampilkan kelemahan kategori, "Membaik", dan rincian

**Files:**
- Modify: `src/features/progress/components/Laporan.tsx`

**Interfaces:**
- Consumes: `Weakness` anggota `'mistake'`, `Report.kindNeed`/`kinds`/`improved`, `KindTrend` (Task 6); `KIND_LABEL` (Task 2); rute `/puzzle?kind=` (Task 7).

- [ ] **Step 1: Impor**

Ganti
```tsx
import { browserStorage, listGames } from '@/features/game-review'
```
dengan
```tsx
import { browserStorage, KIND_LABEL, listGames } from '@/features/game-review'
```

Ganti
```tsx
import { buildReport, findExitLine, type Report, type Weakness } from '../lib/weakness'
```
dengan
```tsx
import { buildReport, findExitLine, type KindTrend, type Report, type Weakness } from '../lib/weakness'
```

- [ ] **Step 2: Helper format**

Ganti
```tsx
const pct = (x: number) => `${Math.round(x * 100)}%`
```
dengan
```tsx
const pct = (x: number) => `${Math.round(x * 100)}%`
const pct1 = (x: number) => `${(x * 100).toFixed(1)}%`
const trendText = (t: KindTrend) =>
  `${pct1(t.before)} → ${pct1(t.recent)} dalam 10 game terakhir ${t.recent < t.before ? '↓ membaik' : t.recent > t.before ? '↑ memburuk' : '→ sama'}`
```

- [ ] **Step 3: Cabang `mistake` di `Item`**

Sisipkan tepat sebelum baris `  const line = lines && w.exitPly ? findExitLine(lines, w.exitSan) : null`:

```tsx
  if (w.kind === 'mistake') {
    return (
      <section className="panel">
        <p>
          <strong>{KIND_LABEL[w.mistake]}</strong>: {pct1(w.rate)} langkahmu salah di kategori ini ({w.count} kali; rata-rata kategori {pct1(w.baseline)}).
        </p>
        {w.trend && <p>{trendText(w.trend)}</p>}
        <div><Button asChild><Link to="/puzzle" search={{ mode: 'own', kind: w.mistake }}>Latih kategori ini</Link></Button></div>
      </section>
    )
  }
```

- [ ] **Step 4: Bagian "Membaik", rincian, dan catatan sisa game**

Sisipkan tepat sebelum `<div className="panel">` yang berisi teks `<strong>Cadangan</strong>`:

```tsx
      {report.need === 0 && report.kindNeed > 0 && (
        <p>Analisis kategori kesalahan butuh {report.kindNeed} game lagi yang direview.</p>
      )}

      {report.improved.length > 0 && (
        <section className="panel">
          <p><strong>Membaik</strong></p>
          <ul>
            {report.improved.map((s) => (
              <li key={s.kind}>{KIND_LABEL[s.kind]}: {s.trend && trendText(s.trend)}</li>
            ))}
          </ul>
        </section>
      )}

      {report.kinds.length > 0 && (
        <details className="panel">
          <summary>Rincian kategori</summary>
          <ul>
            {report.kinds.map((s) => (
              <li key={s.kind}>{KIND_LABEL[s.kind]}: {s.count} kesalahan ({pct1(s.rate)} dari langkahmu)</li>
            ))}
          </ul>
        </details>
      )}

```

- [ ] **Step 5: Typecheck dan seluruh tes**

Run: `npm run typecheck && npm test`
Expected: tanpa error tipe (error `Laporan.tsx` dari Task 6 kini hilang); semua tes lolos.

- [ ] **Step 6: Commit**

```bash
git add src/features/progress/components/Laporan.tsx
git commit -m "feat: show mistake-kind weaknesses, improvements and breakdown in the report"
```

---

### Task 9: Verifikasi akhir

- [ ] **Step 1: Typecheck, tes, build**

Run: `npm run typecheck && npm test && npm run build`
Expected: semua sukses. Catat jumlah tes yang lolos.

- [ ] **Step 2: Pemeriksaan manual di browser**

Run: `npm run dev` lalu buka `http://localhost:3000`.

1. Buka `/review`, review satu game (atau pakai game contoh) dengan username Lichess/Chess.com terisi agar masuk laporan. Buka `/puzzle?mode=own`: chip kategori muncul bila ada kartu berkategori; "Semua" aktif secara bawaan.
2. Klik satu chip: URL berubah ke `?mode=own&kind=...`, judul sesi memuat nama kategori, tombol back kembali ke "Semua".
3. Isi `/puzzle?mode=own&kind=ngawur` secara manual: dianggap tanpa filter (tidak error).
4. Buka `/laporan`: dengan < 10 game berkategori muncul "Analisis kategori kesalahan butuh N game lagi yang direview."; kartu kelemahan kategori, "Membaik", dan "Rincian kategori" hanya muncul setelah data cukup. Untuk memeriksa tanpa menunggu: ekspor JSON, ubah `cats` di berkas cadangan, impor kembali.
5. Pastikan data lama tetap terbaca: buka `/laporan` dengan localStorage dari sebelum perubahan (digest tanpa `cats`) tidak error dan kelemahan fase tetap tampil.

Bila ada langkah yang tidak bisa diperiksa (mis. tak ada game dengan username cocok), katakan itu dengan jelas alih-alih menganggapnya lolos.

- [ ] **Step 3: Ringkas hasil ke pengguna**

Laporkan: tes dan build lolos atau tidak (dengan keluaran), langkah manual yang sudah dan belum diperiksa, serta batas yang diterima (taktik hanya di langkah pertama tiap garis; tren butuh 20 digest berkategori baru).

---

## Self-Review

**Cakupan spec:**
- §1 Klasifikasi → Task 1 (ekstrak logika bersama) dan Task 2 (9 kategori, urutan, `kindOfMove`, `KIND_LABEL`).
- §2 Data: `Digest.cats` + invarian + `isDigest` → Task 3; `Puzzle.kind`/`Card.kind` + `puzzlesFrom` → Task 4; pengisian ulang digest (Task 3) dan kartu (Task 4); cadangan → Task 5.
- §3 Latihan: rute + `key` + validasi → Task 7 Step 1; `dueCards` objek filter + kartu tanpa kind → Task 4; chip, judul, pesan kosong, "Semua kategori" → Task 7 Step 3.
- §4 Laporan: ambang di `PROGRESS` → Task 6 Step 3; kelemahan kategori, baseline tanpa `posisi`, `kindNeed`, tren, "Membaik", urutan dan batas 5 → Task 6; tampilan kartu, "Membaik", rincian → Task 8.
- Pengujian per spec → tiap task memuat tesnya.

**Pemindaian placeholder:** tidak ada TBD/TODO; semua langkah kode memuat kode lengkap.

**Konsistensi tipe:** `Kind`, `KINDS`, `KIND_LABEL`, `kindOfMove` (Task 2) dipakai identik di Task 3, 4, 6, 7, 8. `dueCards(deck, now, { phase, kind })` (Task 4) dipakai di Task 7. `KindTrend`/`KindStat`/`kindNeed`/`kinds`/`improved` (Task 6) dipakai di Task 8. `Weakness` anggota `kind: 'mistake'` dengan field `mistake` konsisten antara Task 6 dan 8.

**Risiko yang diketahui:** Task 6 meninggalkan satu error typecheck sementara di `Laporan.tsx` sampai Task 8; dicatat di Task 6 Step 7.
