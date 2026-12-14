# Lanjut Bermain Setelah Jalur Bukaan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setelah jalur ECO di `/latihan` selesai, pengguna bisa meneruskan game melawan Stockfish (level Mudah/Sedang/Kuat) sampai akhir, dengan coach menilai tiap langkahnya, plus Petunjuk, Ulangi langkah, Menyerah, dan ringkasan berisi PGN.

**Architecture:** Logika baru adalah modul murni `lib/play.ts` (`pickMove`, `gameStatus`, `tally`, `pgnOf`, `fenOf`, `queenPromo`), dites tanpa React. Penilaian langkah dipecah dari `evaluateDeviation` menjadi `deviationFrom` murni. `PlaySession` memegang mesin giliran: analisis A (multiPv 1, latar belakang, posisi yang dihadapi pengguna) dan analisis B (multiPv 2, posisi sesudah langkah pengguna) dipakai untuk menilai langkah dan memilih balasan lawan. Engine dimiliki `TrainingSession` dan dipinjamkan lewat `EngineHandle` agar tidak dibuat dua kali.

**Tech Stack:** TanStack Start (SPA) + TanStack Router, React 19, `chess.js` 1.4, Chessground, Vitest, tema brutalism di `src/styles/theme.css`. Memakai ulang `Engine`/`createBrowserEngine`, `moveLoss`, `baseLabel`, `LABEL_META`, `CONFIG` dari `@/features/game-review`.

## Global Constraints

Nilai disalin dari spec `docs/superpowers/specs/2026-12-14-opening-trainer-play-design.md`. Berlaku untuk semua tugas.

- Level: `kuat` pickSecond 0 / maxLoss 0, `sedang` 0.25 / 10, `mudah` 0.5 / 25 (maxLoss dalam poin persen peluang menang). Bawaan pemilih: **Sedang**.
- Analisis depth `CONFIG.depth.min` (**12**) untuk semua level. Analisis A `multiPv: 1`, analisis B `multiPv: 2`. `whenVisible()` dipanggil sebelum setiap analisis.
- Jeda tampilan balasan lawan minimal **400 ms** setelah label muncul.
- Fase main tidak ada di URL (`/latihan?line=<id>&color=<w|b>` tetap); memuat ulang kembali ke awal jalur. Tidak ada penyimpanan.
- Promosi selalu ke ratu, dengan komentar `ponytail:`.
- Hanya label dasar (`baseLabel`); tanpa Brilliant dan Great; tanpa akurasi keseluruhan.
- Petunjuk tidak mengubah label langkah. Ulangi langkah hanya aktif saat giliran pengguna dan pengguna sudah melangkah minimal sekali di fase main; membatalkan satu pasang langkah (pengguna + balasan lawan) dan labelnya.
- Menyerah = `{ result: 'kalah', reason: 'menyerah' }`, ditangani pemanggil (bukan hasil papan).
- Kegagalan engine (bukan AbortError): pesan "Stockfish tidak tersedia, lawan tidak bisa melangkah." dengan tombol **Coba lagi** (buat ulang engine) dan **Kembali ke ringkasan latihan**; tidak ada langkah yang hilang.
- Token sesi mengabaikan hasil terlambat; `engine.stop()` pada Ulangi langkah, Menyerah, Main lagi; `dispose()` hanya saat `TrainingSession` ditinggalkan.
- Pesan coach: templat tetap berbahasa Indonesia (bagian 7 spec), tanpa penjelasan karangan.
- Target sentuh minimal 44px. Gaya mengikuti token `theme.css` (border 3px tinta, lip tanpa blur, `--radius-ui`, `--radius-sm`, `--radius-xs`).
- Tanpa tes komponen React (mengikuti pola kode yang ada). UI diperiksa lewat `npm run typecheck` dan browser.
- **Jangan commit** kecuali pengguna memintanya (mengikuti plan slice sebelumnya). Plan ini sengaja tidak memuat langkah commit.

## Keputusan di plan ini (melengkapi spec)

1. **Satu fungsi giliran `turn(base, uci | null)`** dipakai untuk langkah pengguna dan untuk kasus jalur ECO berakhir di langkah pengguna (lawan harus melangkah lebih dulu; `uci = null`, tanpa penilaian).
2. **Kegagalan engine saat giliran berjalan** mengembalikan papan ke posisi sebelum langkah pengguna (langkah dimainkan ulang setelah "Coba lagi"), memenuhi "tidak ada langkah yang hilang".
3. **`EngineHandle`** `{ get, stop, reset }` dimiliki `TrainingSession`; `get()` menyatukan pembuatan engine yang bersamaan (analisis A dan B tidak membuat dua engine).
4. **`LabelBadge`** (sudah ada di game-review) diekspor lewat `features/game-review/index.ts` untuk dipakai ringkasan dan panel.
5. **`queenPromo(fen, raw)`** ditambahkan ke `play.ts` dan dipakai juga oleh `TrainingSession` (menggantikan blok promosi inline) agar tidak ada dua salinan.
6. **Tombol "Salin PGN & buka Review"**: bila clipboard ditolak, tidak berpindah halaman (PGN akan hilang); kotak teks dipilih dan pesan menjelaskan.

## Struktur berkas

```
src/features/opening-trainer/
  lib/play.ts, play.test.ts            (baru) Level, LEVELS, LEVEL_NAMES, pickMove, gameStatus, tally, pgnOf, fenOf, queenPromo
  lib/evaluate.ts, evaluate.test.ts    (ubah) deviationFrom; evaluateDeviation membungkusnya
  lib/coach.ts, coach.test.ts          (ubah) peristiwa graded, opponent, undo, ended, engineDown
  components/PlayPanel.tsx             (baru) panel coach fase main
  components/PlaySummary.tsx           (baru) hasil, hitungan label, PGN, tombol akhir
  components/PlaySession.tsx           (baru) papan + mesin giliran; mengekspor EngineHandle
  components/TrainingSummary.tsx       (ubah) pemilih level + Lanjut bermain
  components/TrainingSession.tsx       (ubah) EngineHandle, beralih ke PlaySession, queenPromo
src/features/game-review/index.ts      (ubah) ekspor LabelBadge
src/styles/theme.css                   (ubah) .level-picker, .pgn-box
```

---

### Task 1: Modul murni `lib/play.ts`

**Files:**
- Create: `src/features/opening-trainer/lib/play.ts`
- Test: `src/features/opening-trainer/lib/play.test.ts`

**Interfaces:**
- Consumes: `moveLoss(before: MoveEval, after: MoveEval, color: Color): number` dan `LABEL_META` dari `@/features/game-review`; `parseUci` dari `./trainer`.
- Produces (dipakai Task 3, 4, 5, 6):
  - `type Level = 'mudah' | 'sedang' | 'kuat'`; `LEVELS: Record<Level, { pickSecond: number; maxLoss: number }>`; `LEVEL_NAMES: Record<Level, string>`; `LEVEL_ORDER: Level[]`
  - `pickMove(lines: { uci: string; eval: MoveEval }[], level: Level, color: Color, rng?: () => number): string` (`color` = warna yang melangkah, yaitu lawan)
  - `type GameEnd = { result: 'menang' | 'kalah' | 'remis'; reason: 'skakmat' | 'pat' | 'material' | 'pengulangan' | 'lima-puluh' | 'menyerah' }`
  - `gameStatus(moves: string[], userColor: Color, startFen?: string): GameEnd | null`
  - `tally(labels: MoveLabel[]): Record<MoveLabel, number>`
  - `pgnOf(moves: string[], end: GameEnd | null, userColor: Color): string`
  - `fenOf(moves: string[]): string` (dari posisi awal)
  - `queenPromo(fen: string, raw: string): string` (UCI; menambah `q` bila pion mencapai baris terakhir)

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/opening-trainer/lib/play.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import type { MoveEval } from '@/shared/types/chess'
import { fenOf, gameStatus, LEVELS, pgnOf, pickMove, queenPromo, tally } from './play'

const L = (uci: string, e: MoveEval) => ({ uci, eval: e })
const cp = (n: number): MoveEval => ({ cp: n })

describe('LEVELS', () => {
  it('nilai sesuai spec', () => {
    expect(LEVELS).toEqual({
      kuat: { pickSecond: 0, maxLoss: 0 },
      sedang: { pickSecond: 0.25, maxLoss: 10 },
      mudah: { pickSecond: 0.5, maxLoss: 25 },
    })
  })
})

describe('pickMove', () => {
  const lines = [L('a', cp(50)), L('b', cp(40))]
  it('kuat selalu baris pertama', () => {
    expect(pickMove(lines, 'kuat', 'w', () => 0)).toBe('a')
  })
  it('sedang: baris kedua hanya bila rng di bawah peluang', () => {
    expect(pickMove(lines, 'sedang', 'w', () => 0.1)).toBe('b')
    expect(pickMove(lines, 'sedang', 'w', () => 0.3)).toBe('a')
  })
  it('mudah: peluang 0.5', () => {
    expect(pickMove(lines, 'mudah', 'w', () => 0.4)).toBe('b')
    expect(pickMove(lines, 'mudah', 'w', () => 0.6)).toBe('a')
  })
  it('kerugian di atas batas: tetap baris pertama', () => {
    expect(pickMove([L('a', cp(300)), L('b', cp(-300))], 'mudah', 'w', () => 0)).toBe('a')
  })
  it('baris kedua yang kalah skakmat tidak pernah dipilih', () => {
    expect(pickMove([L('a', cp(0)), L('b', { mate: -1 })], 'mudah', 'w', () => 0)).toBe('a')
  })
  it('satu baris saja: pakai baris itu', () => {
    expect(pickMove([L('a', cp(0))], 'mudah', 'w', () => 0)).toBe('a')
  })
  it('hitam: arah kerugian dari sudut pandang hitam', () => {
    // bagi hitam, cp -300 -> +300 adalah kerugian besar (bila arah salah, kerugian dihitung 0 dan 'b' terpilih)
    expect(pickMove([L('a', cp(-300)), L('b', cp(300))], 'mudah', 'b', () => 0)).toBe('a')
    expect(pickMove([L('a', cp(-50)), L('b', cp(-45))], 'mudah', 'b', () => 0)).toBe('b')
  })
})

describe('gameStatus', () => {
  const FOOLS = ['f2f3', 'e7e5', 'g2g4', 'd8h4'] // putih skakmat
  it('skakmat: kalah/menang tergantung warna pengguna', () => {
    expect(gameStatus(FOOLS, 'w')).toEqual({ result: 'kalah', reason: 'skakmat' })
    expect(gameStatus(FOOLS, 'b')).toEqual({ result: 'menang', reason: 'skakmat' })
  })
  it('pat', () => {
    expect(gameStatus([], 'w', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual({ result: 'remis', reason: 'pat' })
  })
  it('material tak cukup', () => {
    expect(gameStatus([], 'w', 'k7/8/8/8/8/8/8/K7 w - - 0 1')).toEqual({ result: 'remis', reason: 'material' })
  })
  it('tiga kali pengulangan', () => {
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    expect(gameStatus([...shuffle, ...shuffle], 'w')).toEqual({ result: 'remis', reason: 'pengulangan' })
    expect(gameStatus(shuffle, 'w')).toBeNull()
  })
  it('aturan 50 langkah (lewat startFen)', () => {
    expect(gameStatus(['e1e2'], 'w', '4k3/8/8/8/8/8/8/R3K3 w - - 99 80')).toEqual({ result: 'remis', reason: 'lima-puluh' })
  })
  it('game berjalan: null', () => {
    expect(gameStatus(['e2e4', 'e7e5'], 'w')).toBeNull()
  })
})

describe('tally', () => {
  it('menghitung semua label, yang tak muncul bernilai 0', () => {
    const t = tally(['best', 'best', 'blunder', 'good'])
    expect(t).toMatchObject({ best: 2, blunder: 1, good: 1, mistake: 0, brilliant: 0 })
  })
})

describe('pgnOf', () => {
  const moves = ['e2e4', 'e7e5', 'g1f3']
  it('game berjalan: Result * dan nama pemain', () => {
    const pgn = pgnOf(moves, null, 'w')
    expect(pgn).toContain('[Result "*"]')
    expect(pgn).toContain('[White "Kamu"]')
    expect(pgn).toContain('[Black "Stockfish"]')
  })
  it('hitam sebagai pengguna: nama pemain tertukar', () => {
    const pgn = pgnOf(moves, null, 'b')
    expect(pgn).toContain('[White "Stockfish"]')
    expect(pgn).toContain('[Black "Kamu"]')
  })
  it('Result menurut hasil dan warna pengguna', () => {
    expect(pgnOf(moves, { result: 'menang', reason: 'skakmat' }, 'w')).toContain('[Result "1-0"]')
    expect(pgnOf(moves, { result: 'menang', reason: 'skakmat' }, 'b')).toContain('[Result "0-1"]')
    expect(pgnOf(moves, { result: 'kalah', reason: 'menyerah' }, 'w')).toContain('[Result "0-1"]')
    expect(pgnOf(moves, { result: 'remis', reason: 'pat' }, 'w')).toContain('[Result "1/2-1/2"]')
  })
  it('urutan langkah benar dan PGN dapat diparse ulang', () => {
    const pgn = pgnOf(moves, { result: 'kalah', reason: 'menyerah' }, 'w')
    const g = new Chess()
    g.loadPgn(pgn)
    expect(g.history({ verbose: true }).map((m) => m.lan)).toEqual(moves)
    expect(pgn.trimEnd().endsWith('0-1')).toBe(true)
  })
})

describe('fenOf dan queenPromo', () => {
  it('fenOf', () => {
    expect(fenOf([])).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
    expect(fenOf(['e2e4']).split(' ')[1]).toBe('b')
  })
  it('queenPromo: hanya pion yang mencapai baris terakhir', () => {
    expect(queenPromo('8/P7/8/8/8/8/8/k6K w - - 0 1', 'a7a8')).toBe('a7a8q')
    expect(queenPromo('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e4')).toBe('e2e4')
  })
})
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/opening-trainer/lib/play.test.ts`
Expected: FAIL (modul `./play` tidak ditemukan).

- [ ] **Step 3: Implementasi**

`src/features/opening-trainer/lib/play.ts`:

```ts
import { Chess, type Square } from 'chess.js'
import { LABEL_META, moveLoss } from '@/features/game-review'
import type { Color, MoveEval, MoveLabel } from '@/shared/types/chess'
import { parseUci } from './trainer'

export type Level = 'mudah' | 'sedang' | 'kuat'
export const LEVEL_ORDER: Level[] = ['mudah', 'sedang', 'kuat']
export const LEVEL_NAMES: Record<Level, string> = { mudah: 'Mudah', sedang: 'Sedang', kuat: 'Kuat' }
/** maxLoss dalam poin persen peluang menang. */
export const LEVELS: Record<Level, { pickSecond: number; maxLoss: number }> = {
  kuat: { pickSecond: 0, maxLoss: 0 },
  sedang: { pickSecond: 0.25, maxLoss: 10 },
  mudah: { pickSecond: 0.5, maxLoss: 25 },
}

/**
 * Memilih balasan lawan dari baris analisis (terbaik dulu). `color` = warna yang melangkah.
 * ponytail: hanya memilih antara dua langkah teratas; pembatas kekuatan UCI `Skill Level` bila lawan terasa terlalu kuat.
 */
export function pickMove(
  lines: { uci: string; eval: MoveEval }[],
  level: Level,
  color: Color,
  rng: () => number = Math.random,
): string {
  const [first, second] = lines
  if (!second) return first.uci
  const { pickSecond, maxLoss } = LEVELS[level]
  return rng() < pickSecond && moveLoss(first.eval, second.eval, color) <= maxLoss ? second.uci : first.uci
}

export type GameEnd = {
  result: 'menang' | 'kalah' | 'remis'
  reason: 'skakmat' | 'pat' | 'material' | 'pengulangan' | 'lima-puluh' | 'menyerah'
}

/** Memutar ulang semua langkah (agar pengulangan dan aturan 50 langkah akurat). null bila game berjalan. */
export function gameStatus(moves: string[], userColor: Color, startFen?: string): GameEnd | null {
  const g = new Chess(startFen)
  for (const u of moves) g.move(parseUci(u))
  if (g.isCheckmate()) return { result: g.turn() === userColor ? 'kalah' : 'menang', reason: 'skakmat' }
  if (g.isStalemate()) return { result: 'remis', reason: 'pat' }
  if (g.isInsufficientMaterial()) return { result: 'remis', reason: 'material' }
  if (g.isThreefoldRepetition()) return { result: 'remis', reason: 'pengulangan' }
  if (g.isDrawByFiftyMoves()) return { result: 'remis', reason: 'lima-puluh' }
  return null
}

export function tally(labels: MoveLabel[]): Record<MoveLabel, number> {
  const out = Object.fromEntries(Object.keys(LABEL_META).map((l) => [l, 0])) as Record<MoveLabel, number>
  for (const l of labels) out[l]++
  return out
}

export function pgnOf(moves: string[], end: GameEnd | null, userColor: Color): string {
  const g = new Chess()
  for (const u of moves) g.move(parseUci(u))
  const white = userColor === 'w'
  const result = !end ? '*' : end.result === 'remis' ? '1/2-1/2' : (end.result === 'menang') === white ? '1-0' : '0-1'
  g.setHeader('White', white ? 'Kamu' : 'Stockfish')
  g.setHeader('Black', white ? 'Stockfish' : 'Kamu')
  g.setHeader('Result', result)
  const pgn = g.pgn().trimEnd()
  return pgn.endsWith(result) ? pgn : `${pgn} ${result}` // jaga token hasil di akhir movetext
}

export function fenOf(moves: string[]): string {
  const g = new Chess()
  for (const u of moves) g.move(parseUci(u))
  return g.fen()
}

/** UCI dari langkah papan `raw` (4 karakter). ponytail: promosi selalu ke ratu; dialog pilihan bila nanti dibutuhkan. */
export function queenPromo(fen: string, raw: string): string {
  const piece = new Chess(fen).get(raw.slice(0, 2) as Square)
  const rank = raw[3]
  return piece?.type === 'p' && (rank === '8' || rank === '1') ? `${raw}q` : raw
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run src/features/opening-trainer/lib/play.test.ts`
Expected: PASS semua. Bila tes pgn gagal karena format movetext chess.js, sesuaikan hanya implementasi `pgnOf` (bukan tesnya) sampai `loadPgn` dapat mem-parse dan hasil berakhir dengan token `Result`.

---

### Task 2: `deviationFrom` di `evaluate.ts`

**Files:**
- Modify: `src/features/opening-trainer/lib/evaluate.ts`
- Test: `src/features/opening-trainer/lib/evaluate.test.ts` (tambah blok; tes yang ada tidak diubah)

**Interfaces:**
- Consumes: `Deviation`, `parseUci`, `moveLoss`, `baseLabel`, `CONFIG` (sudah ada di berkas).
- Produces: `deviationFrom(before: PositionEval, after: PositionEval | null, fenBefore: string, uci: string): Deviation`. `after` null hanya sah bila langkah mengakhiri game (selain itu melempar `Error`).

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan di akhir `evaluate.test.ts` (impor `deviationFrom` di baris impor yang ada: `import { deviationFrom, evaluateDeviation } from './evaluate'`):

```ts
describe('deviationFrom', () => {
  it('sama dengan evaluateDeviation untuk masukan yang sama', async () => {
    const viaEngine = await evaluateDeviation(scripted(pe(30, ['e2e4']), pe(-60)), START, 'h2h4')
    expect(deviationFrom(pe(30, ['e2e4']), pe(-60), START, 'h2h4')).toEqual(viaEngine)
  })
  it('after null untuk skakmat: eval mate bagi pemain yang melangkah', () => {
    // hitam memberi mat dengan Qh4#; langkah terbaik menurut `before` adalah yang lain, tetapi kerugiannya 0
    const d = deviationFrom(pe(0, ['h7h6']), null, BEFORE_MATE, 'd8h4')
    expect(d).toMatchObject({ label: 'excellent', isBest: false, best: 'h6' })
    expect(d.loss).toBe(0)
  })
  it('after null untuk remis (pat): eval 0, kerugian besar dari posisi menang', () => {
    // Qg6 menghasilkan pat; sebelumnya putih menang (+900)
    const d = deviationFrom(pe(900, ['g1g2']), null, '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'g1g6')
    expect(d.label).toBe('blunder')
  })
  it('after null padahal game belum berakhir: melempar', () => {
    expect(() => deviationFrom(pe(0, ['e2e4']), null, START, 'e2e4')).toThrow()
  })
})
```

(`START`, `BEFORE_MATE`, `pe`, `scripted` sudah didefinisikan di berkas tes.)

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/opening-trainer/lib/evaluate.test.ts`
Expected: FAIL (`deviationFrom` bukan ekspor).

- [ ] **Step 3: Implementasi**

Ganti isi fungsi `evaluateDeviation` di `evaluate.ts` dengan dua fungsi berikut (tipe `Deviation` dan impor lain tetap; tambahkan `PositionEval` ke impor tipe dari `@/shared/types/chess`):

```ts
/** Penilaian murni dari dua analisis. `after` null berarti langkah mengakhiri game (skakmat atau remis). */
export function deviationFrom(before: PositionEval, after: PositionEval | null, fenBefore: string, uci: string): Deviation {
  const game = new Chess(fenBefore)
  const color = game.turn()
  const bestUci = before.lines[0].pv[0] ?? uci
  const best = new Chess(fenBefore).move(parseUci(bestUci)).san

  game.move(parseUci(uci))
  let afterEval: MoveEval
  if (game.isCheckmate()) afterEval = { mate: color === 'w' ? 1 : -1 } // posisi akhir tidak dikirim ke engine
  else if (game.isGameOver()) afterEval = { cp: 0 }
  else if (after) afterEval = after.lines[0].eval
  else throw new Error('Analisis sesudah langkah wajib bila game belum berakhir')

  const loss = moveLoss(before.lines[0].eval, afterEval, color)
  const isBest = uci === bestUci
  return { label: baseLabel(loss, isBest), loss, best, isBest }
}

/**
 * Menilai langkah di luar teori: dua analisis (sebelum dan sesudah langkah) dengan rumus yang sama seperti review.
 * Mengembalikan null bila engine gagal; AbortError diteruskan agar pembatalan terdeteksi pemanggil.
 */
export async function evaluateDeviation(engine: Engine, fenBefore: string, uci: string): Promise<Deviation | null> {
  try {
    const before = await engine.analyze({ fen: fenBefore, depth: CONFIG.depth.min, multiPv: 1 })
    const game = new Chess(fenBefore)
    game.move(parseUci(uci))
    const after = game.isGameOver() ? null : await engine.analyze({ fen: game.fen(), depth: CONFIG.depth.min, multiPv: 1 })
    return deviationFrom(before, after, fenBefore, uci)
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return null
  }
}
```

- [ ] **Step 4: Jalankan, pastikan lulus (termasuk tes lama)**

Run: `npx vitest run src/features/opening-trainer/lib/evaluate.test.ts`
Expected: PASS semua, tes `evaluateDeviation` yang ada tidak diubah.

---

### Task 3: Peristiwa coach fase main

**Files:**
- Modify: `src/features/opening-trainer/lib/coach.ts`
- Test: `src/features/opening-trainer/lib/coach.test.ts`

**Interfaces:**
- Consumes: `Deviation` (evaluate.ts), `GameEnd` (play.ts, impor tipe saja).
- Produces: `CoachEvent` bertambah:
  - `{ kind: 'graded'; san: string; deviation: Deviation }`
  - `{ kind: 'opponent'; san: string }`
  - `{ kind: 'undo' }`
  - `{ kind: 'ended'; end: GameEnd }`
  - `{ kind: 'engineDown' }`
  (`'hint'` yang ada dipakai ulang; teksnya sama dengan spec.)

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke `coach.test.ts`:

```ts
describe('coachMessage fase main', () => {
  const dev = (label: 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder', loss = 0) => ({ label, loss, best: 'Nf3', isBest: label === 'best' })
  it('graded: label saja untuk langkah baik', () => {
    expect(coachMessage({ kind: 'graded', san: 'e4', deviation: dev('best') })).toBe('e4: Best.')
    expect(coachMessage({ kind: 'graded', san: 'e4', deviation: dev('good', 3) })).toBe('e4: Good.')
  })
  it('graded: Inaccuracy, Mistake, Blunder menambah penurunan dan langkah lebih baik', () => {
    expect(coachMessage({ kind: 'graded', san: 'h5', deviation: dev('mistake', 13.6) })).toBe(
      'h5: Mistake. Peluang menang turun ±14%. Langkah yang lebih baik: Nf3.',
    )
    expect(coachMessage({ kind: 'graded', san: 'h5', deviation: dev('inaccuracy', 6) })).toContain('Langkah yang lebih baik: Nf3.')
    expect(coachMessage({ kind: 'graded', san: 'h5', deviation: dev('blunder', 40) })).toContain('±40%')
  })
  it('lawan, ulangi, engine', () => {
    expect(coachMessage({ kind: 'opponent', san: 'Nc6' })).toBe('Lawan memainkan Nc6.')
    expect(coachMessage({ kind: 'undo' })).toBe('Langkah dibatalkan. Giliranmu lagi.')
    expect(coachMessage({ kind: 'engineDown' })).toBe('Stockfish tidak tersedia, lawan tidak bisa melangkah.')
  })
  it('akhir game', () => {
    expect(coachMessage({ kind: 'ended', end: { result: 'menang', reason: 'skakmat' } })).toBe('Skakmat, kamu menang.')
    expect(coachMessage({ kind: 'ended', end: { result: 'kalah', reason: 'skakmat' } })).toBe('Skakmat, kamu kalah.')
    expect(coachMessage({ kind: 'ended', end: { result: 'kalah', reason: 'menyerah' } })).toBe('Kamu menyerah.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'pat' } })).toBe('Remis karena pat.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'material' } })).toBe('Remis karena material tak cukup.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'pengulangan' } })).toBe('Remis karena tiga kali pengulangan.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'lima-puluh' } })).toBe('Remis karena aturan 50 langkah.')
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/opening-trainer/lib/coach.test.ts`
Expected: FAIL (tipe/peristiwa belum ada; `switch` mengembalikan `undefined`).

- [ ] **Step 3: Implementasi**

Di `coach.ts`: tambah `import type { GameEnd } from './play'`; perluas union `CoachEvent` dengan lima peristiwa di atas; tambah konstanta dan kasus:

```ts
const END_REASON: Record<GameEnd['reason'], string> = {
  skakmat: 'skakmat',
  pat: 'pat',
  material: 'material tak cukup',
  pengulangan: 'tiga kali pengulangan',
  'lima-puluh': 'aturan 50 langkah',
  menyerah: 'menyerah',
}
```

```ts
    case 'graded': {
      const d = e.deviation
      const head = `${e.san}: ${LABEL_META[d.label].name}.`
      return d.label === 'inaccuracy' || d.label === 'mistake' || d.label === 'blunder'
        ? `${head} Peluang menang turun ±${Math.round(d.loss)}%. Langkah yang lebih baik: ${d.best}.`
        : head
    }
    case 'opponent':
      return `Lawan memainkan ${e.san}.`
    case 'undo':
      return 'Langkah dibatalkan. Giliranmu lagi.'
    case 'engineDown':
      return 'Stockfish tidak tersedia, lawan tidak bisa melangkah.'
    case 'ended':
      if (e.end.reason === 'menyerah') return 'Kamu menyerah.'
      if (e.end.reason === 'skakmat') return e.end.result === 'menang' ? 'Skakmat, kamu menang.' : 'Skakmat, kamu kalah.'
      return `Remis karena ${END_REASON[e.end.reason]}.`
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/opening-trainer/lib/coach.test.ts && npm run typecheck`
Expected: PASS; typecheck bersih (switch tetap menyeluruh).

---

### Task 4: Komponen presentasi `PlayPanel`, `PlaySummary`, gaya, ekspor `LabelBadge`

**Files:**
- Modify: `src/features/game-review/index.ts` (tambah `export { LabelBadge } from './components/LabelBadge'`)
- Modify: `src/styles/theme.css` (tambah di dekat `.coach-actions`, sekitar baris 279)
- Create: `src/features/opening-trainer/components/PlayPanel.tsx`
- Create: `src/features/opening-trainer/components/PlaySummary.tsx`

**Interfaces:**
- Consumes: `GameEnd`, `tally`, `pgnOf` (Task 1); `coachMessage` (Task 3); `LabelBadge`, `LABEL_META`.
- Produces:
  - `PlayPanel` props: `{ opening: Opening | null; message: string; last: { label: MoveLabel } | null; busy: boolean; canHint: boolean; canUndo: boolean; onHint: () => void; onUndo: () => void; onSurrender: () => void }`
  - `PlaySummary` props: `{ end: GameEnd; moves: string[]; userColor: Color; labels: MoveLabel[]; opening: Opening | null; onAgain: () => void }`

- [ ] **Step 1: Ekspor `LabelBadge`**

Tambahkan baris `export { LabelBadge } from './components/LabelBadge'` ke `src/features/game-review/index.ts` (ekspor `LabelBadge` bernama; periksa nama ekspor di `LabelBadge.tsx` dan sesuaikan bila berbeda).

- [ ] **Step 2: Gaya**

Tambahkan ke `src/styles/theme.css` setelah aturan `.coach-actions`:

```css
.level-picker { border: 3px solid var(--color-ink); border-radius: var(--radius-sm); padding: 0.25rem 0.75rem; display: flex; flex-wrap: wrap; gap: 0 1rem; margin: 0; }
.level-picker legend { font-weight: 700; padding: 0 0.25rem; }
.level-picker label { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 44px; font-weight: 700; cursor: pointer; }
.pgn-box { width: 100%; min-height: 6rem; font-family: var(--font-mono); border: 3px solid var(--color-ink); border-radius: var(--radius-sm); padding: 0.5rem; resize: vertical; }
```

- [ ] **Step 3: `PlayPanel.tsx`**

```tsx
import { LabelBadge } from '@/features/game-review'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { MoveLabel, Opening } from '@/shared/types/chess'

type Props = {
  opening: Opening | null
  message: string
  /** Label langkah terakhir pengguna. */
  last: { label: MoveLabel } | null
  busy: boolean
  canHint: boolean
  canUndo: boolean
  onHint: () => void
  onUndo: () => void
  onSurrender: () => void
}

export function PlayPanel({ opening, message, last, busy, canHint, canUndo, onHint, onUndo, onSurrender }: Props) {
  return (
    <div className="card coach-panel">
      <div className="coach-head">
        {opening && <OpeningBadge opening={opening} />}
        <span className="mono">{busy ? 'Lawan berpikir…' : 'Giliranmu'}</span>
        {last && <LabelBadge label={last.label} />}
      </div>
      <p className="coach-message" aria-live="polite" aria-busy={busy}>{message}</p>
      <div className="coach-actions">
        <Button variant="outline" onClick={onHint} disabled={!canHint}>Petunjuk</Button>
        <Button variant="outline" onClick={onUndo} disabled={!canUndo}>Ulangi langkah</Button>
        <Button variant="secondary" onClick={onSurrender}>Menyerah</Button>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: `PlaySummary.tsx`**

```tsx
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { LabelBadge, LABEL_META } from '@/features/game-review'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Color, MoveLabel, Opening } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { pgnOf, tally, type GameEnd } from '../lib/play'

type Props = { end: GameEnd; moves: string[]; userColor: Color; labels: MoveLabel[]; opening: Opening | null; onAgain: () => void }

export function PlaySummary({ end, moves, userColor, labels, opening, onAgain }: Props) {
  const navigate = useNavigate()
  const box = useRef<HTMLTextAreaElement>(null)
  const [note, setNote] = useState('')
  const pgn = useMemo(() => pgnOf(moves, end, userColor), [moves, end, userColor])
  const counts = useMemo(() => tally(labels), [labels])
  const shown = (Object.keys(counts) as MoveLabel[]).filter((l) => counts[l] > 0)

  async function copyAndOpen() {
    try {
      await navigator.clipboard.writeText(pgn)
    } catch {
      // Clipboard ditolak atau tidak ada: tetap di halaman agar PGN tidak hilang.
      setNote('Clipboard ditolak. Salin PGN dari kotak di atas, lalu tempel di halaman Review.')
      box.current?.select()
      return
    }
    navigate({ to: '/review' })
  }

  return (
    <div className="card coach-panel">
      <div className="coach-head">{opening && <OpeningBadge opening={opening} />}</div>
      <p className="coach-message" aria-live="polite">{coachMessage({ kind: 'ended', end })}</p>
      {shown.length > 0 && (
        <table aria-label="Label langkah">
          <tbody>
            {shown.map((l) => (
              <tr key={l}>
                <th scope="row"><LabelBadge label={l} /> {LABEL_META[l].name}</th>
                <td className="mono">{counts[l]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <textarea ref={box} className="pgn-box" readOnly value={pgn} aria-label="PGN game" />
      {note && <p role="status" className="coach-sub">{note}</p>}
      <div className="coach-actions">
        <Button onClick={copyAndOpen}>Salin PGN &amp; buka Review</Button>
        <Button variant="outline" onClick={onAgain}>Main lagi</Button>
        <Button variant="outline" asChild><Link to="/latihan">Pilih bukaan lain</Link></Button>
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Typecheck**

Run: `npm run typecheck`
Expected: bersih (komponen belum dipakai; keduanya hanya harus kompilasi).

---

### Task 5: `PlaySession` (mesin giliran)

**Files:**
- Create: `src/features/opening-trainer/components/PlaySession.tsx`

**Interfaces:**
- Consumes: `deviationFrom` (Task 2); `fenOf`, `gameStatus`, `pickMove`, `queenPromo`, `Level` (Task 1); `coachMessage` (Task 3); `PlayPanel`, `PlaySummary` (Task 4); `sanOf` dari `../lib/trainer`; `Board`.
- Produces:
  - `export type EngineHandle = { get: () => Promise<Engine>; stop: () => void; reset: () => void }`
  - `PlaySession` props: `{ name: string; startMoves: string[]; color: Color; level: Level; eco: Eco; handle: EngineHandle; onBack: () => void; onAgain: () => void }`

Perilaku kunci (semua dari spec bagian 2 dan 5):
- Papan interaktif hanya saat giliran pengguna, tidak `busy`, game belum berakhir, engine tidak gagal.
- Analisis A (`startA`) dimulai oleh efek begitu posisi giliran pengguna muncul; `ensureA(fen)` memakai A yang ada atau memulai baru.
- `turn(base, uci)` menjalankan: tunggu A → (game berakhir? nilai tanpa B) → B → nilai → tampilkan label → jeda 400 ms → balasan lawan.
- Kegagalan engine mengembalikan papan ke `base`, `failed = true`.

- [ ] **Step 1: Tulis komponen**

```tsx
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { CONFIG } from '@/features/game-review'
import type { Eco } from '@/features/openings'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import type { Engine } from '@/shared/engine/engine'
import { whenVisible } from '@/shared/lib/visibility'
import type { Color, PositionEval } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { deviationFrom, type Deviation } from '../lib/evaluate'
import { fenOf, gameStatus, pickMove, queenPromo, type GameEnd, type Level } from '../lib/play'
import { sanOf } from '../lib/trainer'
import { PlayPanel } from './PlayPanel'
import { PlaySummary } from './PlaySummary'

/** Engine milik TrainingSession yang dipinjamkan ke fase main. */
export type EngineHandle = { get: () => Promise<Engine>; stop: () => void; reset: () => void }

const OPPONENT_MIN_MS = 400
const DEPTH = CONFIG.depth.min
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const SURRENDER: GameEnd = { result: 'kalah', reason: 'menyerah' }

type Props = {
  name: string
  startMoves: string[]
  color: Color
  level: Level
  eco: Eco
  handle: EngineHandle
  onBack: () => void
  onAgain: () => void
}

export function PlaySession({ name, startMoves, color, level, eco, handle, onBack, onAgain }: Props) {
  const [moves, setMoves] = useState(startMoves)
  const [graded, setGraded] = useState<{ san: string; deviation: Deviation }[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [surrendered, setSurrendered] = useState(false)
  const [hint, setHint] = useState<{ level: 1 | 2; uci: string } | null>(null)
  const [rev, setRev] = useState(0)
  const token = useRef(0)
  /** Analisis A: posisi yang dihadapi pengguna, dianalisis di latar belakang. */
  const a = useRef<{ fen: string; p: Promise<PositionEval> } | null>(null)

  const fen = useMemo(() => fenOf(moves), [moves])
  const userTurn = fen.split(' ')[1] === color
  const end = useMemo(() => (surrendered ? SURRENDER : gameStatus(moves, color)), [surrendered, moves, color])
  const canAct = userTurn && !busy && !end && !failed
  const opening = useMemo(() => eco.identify(moves).opening, [eco, moves])

  function startA(fenNow: string): Promise<PositionEval> {
    const mine = token.current
    const p = whenVisible().then(() => handle.get()).then((e) => e.analyze({ fen: fenNow, depth: DEPTH, multiPv: 1 }))
    p.catch((e: Error) => {
      if (e.name !== 'AbortError' && token.current === mine) setFailed(true)
    })
    a.current = { fen: fenNow, p }
    return p
  }
  const ensureA = (fenNow: string) => (a.current?.fen === fenNow ? a.current.p : startA(fenNow))

  async function analyzeB(fenNow: string): Promise<PositionEval> {
    await whenVisible()
    return (await handle.get()).analyze({ fen: fenNow, depth: DEPTH, multiPv: 2 })
  }

  /** Satu giliran penuh. `uci` null: lawan melangkah lebih dulu (jalur ECO berakhir di langkah pengguna). */
  async function turn(base: string[], uci: string | null) {
    const mine = ++token.current
    const stale = () => token.current !== mine
    const baseFen = fenOf(base)
    const now = uci ? [...base, uci] : base
    const nowFen = fenOf(now)
    setBusy(true)
    setHint(null)
    if (uci) setMoves(now)
    try {
      const before = uci ? await ensureA(baseFen) : null
      if (stale()) return
      const san = uci ? sanOf(baseFen, uci) : ''

      if (uci && gameStatus(now, color)) {
        // Langkah pengguna mengakhiri game: dinilai tanpa B, tidak ada balasan.
        setGraded((g) => [...g, { san, deviation: deviationFrom(before!, null, baseFen, uci) }])
        setBusy(false)
        return
      }

      const b = await analyzeB(nowFen)
      if (stale()) return
      let verdict = ''
      if (uci) {
        const deviation = deviationFrom(before!, b, baseFen, uci)
        setGraded((g) => [...g, { san, deviation }])
        verdict = coachMessage({ kind: 'graded', san, deviation })
        setMessage(verdict)
      }
      const reply = pickMove(
        b.lines.map((l) => ({ uci: l.pv[0], eval: l.eval })),
        level,
        color === 'w' ? 'b' : 'w',
      )
      await delay(OPPONENT_MIN_MS) // label sempat terbaca sebelum lawan melangkah
      if (stale()) return
      setMoves([...now, reply])
      setMessage([verdict, coachMessage({ kind: 'opponent', san: sanOf(nowFen, reply) })].filter(Boolean).join(' '))
      setBusy(false)
    } catch (e) {
      if (stale() || (e as Error).name === 'AbortError') return
      // Engine gagal: kembalikan papan ke posisi sebelum langkah pengguna; langkah dimainkan ulang setelah "Coba lagi".
      setMoves(base)
      setBusy(false)
      setFailed(true)
      setRev((r) => r + 1)
      setMessage(coachMessage({ kind: 'engineDown' }))
    }
  }

  // Mulai analisis A begitu posisi giliran pengguna muncul (pengguna sedang berpikir).
  useEffect(() => {
    if (end || failed || busy || !userTurn) return
    if (a.current?.fen !== fen) startA(fen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, userTurn, end, failed, busy])

  // Jalur ECO berakhir di langkah pengguna: lawan melangkah lebih dulu.
  useEffect(() => {
    if (!end && !userTurn) void turn(startMoves, null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Analisis tertunda dihentikan saat halaman atau fase ditinggalkan.
  useEffect(
    () => () => {
      token.current++
      handle.stop()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (!canAct) return map // papan dikunci saat lawan berpikir atau game selesai
    for (const m of new Chess(fen).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [fen, canAct])

  function onBoardMove(raw: string) {
    if (!canAct) return
    void turn(moves, queenPromo(fen, raw))
  }

  async function onHint() {
    if (!canAct) return
    const mine = token.current
    try {
      const pos = await ensureA(fen) // menunggu A bila belum selesai
      if (token.current !== mine) return
      const next = hint && hint.uci === pos.lines[0].pv[0] ? 2 : 1
      setHint({ level: next, uci: pos.lines[0].pv[0] })
      setMessage(coachMessage({ kind: 'hint', level: next }))
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setFailed(true)
      setMessage(coachMessage({ kind: 'engineDown' }))
    }
  }

  function onUndo() {
    if (!canAct || graded.length === 0) return
    token.current++
    handle.stop()
    a.current = null // efek memulai A baru untuk posisi hasil pembatalan
    setMoves((m) => m.slice(0, -2))
    setGraded((g) => g.slice(0, -1))
    setHint(null)
    setRev((r) => r + 1)
    setMessage(coachMessage({ kind: 'undo' }))
  }

  function onSurrender() {
    token.current++
    handle.stop()
    setBusy(false)
    setSurrendered(true)
  }

  function onRetry() {
    token.current++
    handle.reset()
    a.current = null
    setBusy(false)
    setFailed(false)
    setMessage('')
    if (fen.split(' ')[1] !== color) void turn(moves, null) // lawan yang harus melangkah
  }

  return (
    <main className="page">
      <h1>{name}</h1>
      <section className="review" aria-label="Sesi bermain">
        <div className="board-col">
          <Board
            fen={fen}
            orientation={color === 'w' ? 'white' : 'black'}
            lastMove={moves.length > 0 ? moves[moves.length - 1] : undefined}
            check={new Chess(fen).inCheck()}
            interactive={{ dests, onMove: onBoardMove }}
            highlight={hint ? hint.uci.slice(0, 2) : undefined}
            bestMove={hint?.level === 2 ? hint.uci : undefined}
            resetKey={rev}
          />
        </div>
        <div className="side-col">
          {end ? (
            <PlaySummary
              end={end}
              moves={moves}
              userColor={color}
              labels={graded.map((g) => g.deviation.label)}
              opening={opening}
              onAgain={onAgain}
            />
          ) : failed ? (
            <div className="card coach-panel">
              <p role="alert" className="error">{coachMessage({ kind: 'engineDown' })}</p>
              <div className="coach-actions">
                <Button onClick={onRetry}>Coba lagi</Button>
                <Button variant="outline" onClick={onBack}>Kembali ke ringkasan latihan</Button>
              </div>
            </div>
          ) : (
            <PlayPanel
              opening={opening}
              message={message}
              last={graded.length > 0 ? { label: graded[graded.length - 1].deviation.label } : null}
              busy={busy}
              canHint={canAct}
              canUndo={canAct && graded.length > 0}
              onHint={onHint}
              onUndo={onUndo}
              onSurrender={onSurrender}
            />
          )}
        </div>
      </section>
    </main>
  )
}
```

Catatan untuk implementer: Petunjuk tingkat 2 dihitung dari `hint.uci` yang sama dengan hasil A (tingkat 1 lalu klik lagi = tingkat 2; klik ketiga tetap 2). Bila lint `react-hooks/exhaustive-deps` tidak dipakai di proyek ini, hapus komentar `eslint-disable`.

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: bersih. Perbaiki kesalahan tipe di berkas ini saja (mis. `l.pv[0]` bertipe `string`).

---

### Task 6: Sambungkan ke `TrainingSummary` dan `TrainingSession`

**Files:**
- Modify: `src/features/opening-trainer/components/TrainingSummary.tsx`
- Modify: `src/features/opening-trainer/components/TrainingSession.tsx`

**Interfaces:**
- Consumes: `LEVEL_ORDER`, `LEVEL_NAMES`, `Level`, `gameStatus`, `queenPromo` (Task 1); `PlaySession`, `EngineHandle` (Task 5).
- Produces: `TrainingSummary` props bertambah `canContinue: boolean` dan `onPlay: (level: Level) => void`.

- [ ] **Step 1: `TrainingSummary.tsx`**

Tambah impor `useState` dari `react`, dan `LEVEL_NAMES, LEVEL_ORDER, type Level` dari `../lib/play`. Ubah props dan sisipkan pemilih level sebelum `coach-actions`:

```tsx
type Props = {
  state: TrainerState
  opening: Opening | null
  canContinue: boolean
  onPlay: (level: Level) => void
  onRestart: () => void
}
```

Di badan komponen: `const [level, setLevel] = useState<Level>('sedang')`. Sisipkan sebelum `<div className="coach-actions">`:

```tsx
      {canContinue && (
        <fieldset className="level-picker">
          <legend>Level lawan</legend>
          {LEVEL_ORDER.map((l) => (
            <label key={l}>
              <input type="radio" name="level" value={l} checked={level === l} onChange={() => setLevel(l)} />
              {LEVEL_NAMES[l]}
            </label>
          ))}
        </fieldset>
      )}
```

Dan di dalam `coach-actions`, sebelum tombol "Latih lagi":

```tsx
        {canContinue && <Button onClick={() => onPlay(level)}>Lanjut bermain</Button>}
```

- [ ] **Step 2: `TrainingSession.tsx`, engine handle**

Tambah impor: `gameStatus, queenPromo, type Level` dari `../lib/play`; `PlaySession, type EngineHandle` dari `./PlaySession`; `type Engine` sudah ada. Tambahkan state dan handle setelah `engineRef`:

```tsx
  const [play, setPlay] = useState<Level | null>(null)
  const pendingEngine = useRef<Promise<Engine> | null>(null)
  const handle = useMemo<EngineHandle>(
    () => ({
      get() {
        if (engineRef.current) return Promise.resolve(engineRef.current)
        // Panggilan bersamaan (analisis A dan B) berbagi satu pembuatan engine.
        pendingEngine.current ??= createBrowserEngine()
          .then((e) => (engineRef.current = e))
          .finally(() => { pendingEngine.current = null })
        return pendingEngine.current
      },
      stop: () => engineRef.current?.stop(),
      reset() {
        engineRef.current?.dispose()
        engineRef.current = null
      },
    }),
    [],
  )
  const canContinue = useMemo(() => finished && !gameStatus(t.line, color), [finished, t.line, color])
```

(`finished` didefinisikan setelah `fen` di kode yang ada; letakkan `canContinue` setelah baris `const finished = isFinished(t)`. `useMemo`/`useRef` sudah diimpor.)

- [ ] **Step 3: `TrainingSession.tsx`, pakai handle di fase latihan dan `queenPromo`**

Di `onBoardMove`, ganti blok promosi:

```tsx
    const game = new Chess(fen)
    const from = raw.slice(0, 2)
    const to = raw.slice(2, 4)
    const uci = queenPromo(fen, raw)
    const san = game.move({ from, to, promotion: uci[4] }).san // legal: berasal dari `dests`
```

(Hapus komentar `ponytail:` dan konstanta `promo` lama; impor `type Square` dari `chess.js` tidak lagi dipakai, hapus.) Ganti `engineRef.current ??= await createBrowserEngine()` dan baris `evaluateDeviation(...)` di blok `try` menjadi:

```tsx
      await whenVisible()
      deviation = await evaluateDeviation(await handle.get(), fen, uci)
```

- [ ] **Step 4: `TrainingSession.tsx`, beralih ke fase main**

Ubah `onRestart` agar juga keluar dari fase main (tambah `setPlay(null)` setelah `setJudging(false)`). Di `return`, sebelum `<main className="page">`:

```tsx
  if (play) {
    return (
      <PlaySession
        name={line.name}
        startMoves={t.line}
        color={color}
        level={play}
        eco={eco}
        handle={handle}
        onBack={() => setPlay(null)}
        onAgain={onRestart}
      />
    )
  }
```

Dan teruskan props baru ke `TrainingSummary`: `canContinue={canContinue} onPlay={setPlay}`.

- [ ] **Step 5: Verifikasi otomatis**

Run: `npm run typecheck && npm test`
Expected: typecheck bersih; seluruh tes lulus (tes lama tidak berubah).

---

### Task 7: Verifikasi di browser

**Files:** tidak ada perubahan kode kecuali menemukan bug (perbaiki di berkas terkait, tambahkan tes bila bug ada di `lib/`).

Jalankan `npm run dev` (port 3000), buka `/latihan`, pilih bukaan pendek (mis. Italian Game), selesaikan jalurnya. Centang tiap butir; catat yang gagal.

- [ ] **Layar akhir latihan**: pemilih level (bawaan Sedang) dan tombol **Lanjut bermain** muncul; pada jalur yang berakhir skakmat tombol tidak muncul.
- [ ] **Tiap level** (Mudah, Sedang, Kuat) dimulai dari posisi akhir jalur, warna pengguna sama; lawan membalas (jeda tampilan terasa ≥ 400 ms setelah label).
- [ ] **Label** tampil tiap langkah (badge + pesan "`<SAN>`: `<Label>`."; Inaccuracy/Mistake/Blunder menambah penurunan dan langkah lebih baik).
- [ ] **Petunjuk** dua tingkat: sorot petak asal lalu panah; juga saat ditekan sebelum analisis A selesai (langsung setelah lawan melangkah); label langkah tidak berubah.
- [ ] **Ulangi langkah**: nonaktif sebelum langkah pertama di fase main dan saat lawan berpikir; saat aktif, membatalkan pasangan langkah dan label.
- [ ] **Jalur yang berakhir di langkah pengguna** (mis. warna yang membuat lawan harus melangkah dulu): lawan melangkah otomatis tanpa label.
- [ ] **Menyerah** langsung ke ringkasan "Kamu menyerah."
- [ ] **Akhir lewat skakmat** (mainkan lawan Mudah sampai mat, atau menyerahkan skakmat sendiri): ringkasan, hitungan label, PGN di kotak teks.
- [ ] **Salin PGN & buka Review**: PGN tersalin dan `/review` terbuka; dengan izin clipboard ditolak (DevTools → izin), halaman tidak berpindah, kotak PGN terpilih, pesan muncul.
- [ ] **Engine gagal**: blokir `public`/worker Stockfish di DevTools (atau ubah sementara URL engine) sebelum Lanjut bermain: muncul "Stockfish tidak tersedia…" dengan **Coba lagi** dan **Kembali ke ringkasan latihan**; setelah engine pulih, Coba lagi berjalan dan langkah dapat dimainkan ulang.
- [ ] **Mulai ulang / meninggalkan halaman saat lawan berpikir** (pindah ke `/openings`, kembali): tidak ada galat konsol, tidak ada langkah susulan.
- [ ] **Main lagi** kembali ke awal jalur; **Pilih bukaan lain** ke pemilih.
- [ ] **Tinggi sentuh** semua tombol dan radio level ≥ 44px (DevTools, mode HP 375px).
- [ ] Catat waktu per giliran di desktop dan (bila ada) HP untuk risiko 2 di spec.

---

## Self-review terhadap spec

- **Bagian 1 (cakupan)**: Lanjut bermain + level (Task 6), label/Petunjuk/Ulangi/Menyerah (Task 5), akhir game + ringkasan + PGN (Task 1, 4), Salin & buka Review (Task 4).
- **Bagian 2 (alur)**: tombol hanya bila game belum berakhir (`canContinue`, Task 6); fase tidak di URL (state lokal, Task 6); papan terkunci + jeda 400 ms (Task 5); Petunjuk tidak mengubah label (hanya `setHint`); Ulangi aktif hanya bila `graded.length > 0` dan giliran pengguna; clipboard ditolak (Task 4).
- **Bagian 3 (`play.ts`)**: semua fungsi dan tes (Task 1). `rng` disuntikkan dengan bawaan `Math.random`.
- **Bagian 4 (`deviationFrom`)**: Task 2; `evaluateDeviation` dan tes lama tidak berubah.
- **Bagian 5 (siklus analisis)**: A di latar belakang lewat efek, B setelah langkah, tidak ada B bila game berakhir, `whenVisible()` sebelum setiap analisis, token sesi, `stop()`/`dispose()`, kegagalan engine dengan Coba lagi dan Kembali (Task 5, 6).
- **Bagian 6 (berkas)**: semua berkas ada; `Board` tidak diubah.
- **Bagian 7 (pesan)**: Task 3 mencakup semua templat.
- **Bagian 8 (tes)**: unit di Task 1-3; butir browser di Task 7.
- **Konsistensi tipe**: `GameEnd`, `Level`, `EngineHandle`, `Deviation`, dan nama fungsi sama di semua tugas; peristiwa coach `graded/opponent/undo/ended/engineDown/hint` sesuai Task 3 dan dipakai di Task 5.
