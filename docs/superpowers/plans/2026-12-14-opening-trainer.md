# Latihan Bukaan Interaktif dengan Coach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambah halaman `/latihan`: pengguna memilih satu bukaan (pencarian atau keluarga), memainkan langkahnya sendiri di papan, lawan membalas otomatis menurut jalur ECO, dan coach memberi umpan balik (benar, teori lain, di luar teori dinilai Stockfish), petunjuk bertahap, dan ringkasan akhir.

**Architecture:** Logika latihan adalah mesin keadaan murni (`trainer.ts`) dengan pembuat pesan murni (`coach.ts`) dan penilai langkah di atas antarmuka `Engine` (`evaluate.ts`), semuanya dites tanpa React. Data jalur adalah berkas kedua `public/eco-lines.json` yang dibuat skrip build yang sama dengan `eco.json`. UI (`OpeningTrainer`, `LinePicker`, `TrainingSession`, `CoachPanel`, `TrainingSummary`) hanya merender keadaan dan meneruskan masukan. Engine Stockfish dibuat malas, hanya saat langkah di luar teori pertama.

**Tech Stack:** TanStack Start (SPA) + TanStack Router, React 19, `chess.js`, Chessground, Vitest, tema brutalism di `src/styles/theme.css`. Memakai ulang `Engine`/`createBrowserEngine`, `moveLoss`, `baseLabel`, `LABEL_META`, `CONFIG` dari fitur yang sudah ada.

## Global Constraints

Nilai di bawah disalin dari spec `docs/superpowers/specs/2026-12-14-opening-trainer-design.md`. Berlaku untuk semua tugas.

- Tanpa backend dan tanpa penyimpanan: tidak ada yang ditulis ke localStorage di slice ini.
- Rute `/latihan` dengan search `{ line?: number; color?: 'w' | 'b' }`. Id jalur = indeks di `eco-lines.json`.
- Jeda langkah otomatis lawan: **600 ms**. Depth coach: `CONFIG.depth.min` (**12**), `multiPv: 1`.
- Engine dibuat **malas** (hanya saat langkah di luar teori pertama), dipakai ulang, dan `dispose()` saat halaman ditinggalkan. Hasil evaluasi yang terlambat (token sesi berganti) diabaikan.
- Selama lawan melangkah atau coach menilai, papan dikunci (`dests` kosong).
- Pesan coach: templat tetap berbahasa Indonesia, hanya memakai nama bukaan, label, angka, dan SAN. Tidak ada penjelasan teori karangan. Langkah jalur yang benar tidak dibocorkan kecuali lewat petunjuk tingkat 2 dan "Tampilkan langkah".
- Hasil per langkah: `bersih` (benar pertama kali, tanpa petunjuk), `petunjuk` (benar setelah petunjuk, tanpa salah langkah), `salah` (minimal satu salah langkah, atau "Tampilkan langkah"). Salah langkah menang atas petunjuk.
- Kegagalan engine tidak boleh memblokir latihan (pesan turun ke "Bukan langkah teori. Coba lagi.").
- Target sentuh minimal 44px. Setiap tampilan punya keadaan memuat, kosong, dan galat sendiri. Gaya mengikuti token `theme.css` (border 3px tinta, lip tanpa blur, `--radius-ui`, `--radius-sm`, `--radius-xs`).
- Tanpa tes komponen React (mengikuti pola kode yang ada). UI diperiksa lewat `npm run typecheck` dan browser.
- **Jangan commit** kecuali pengguna memintanya. Rencana ini sengaja tidak memuat langkah commit.

## Keputusan di plan ini (menyimpang atau melengkapi spec)

1. **"Buka di explorer" hanya menaut ke `/openings`**, bukan ke posisi jalur tadi, karena explorer belum punya state di URL (path explorer di URL sudah ditunda di spec sebelumnya).
2. **Accordion keluarga** dirender hanya untuk satu keluarga yang terbuka (bukan 149 `<details>` berisi 3.865 baris), supaya DOM tetap kecil.
3. **Pencarian** menampilkan maksimal 50 hasil dengan keterangan jumlah total.
4. **Papan dikembalikan setelah langkah salah** lewat prop `resetKey` pada `Board` (menambah dependensi efek `set()`), karena FEN yang sama tidak memicu pembaruan sehingga bidak yang sudah diseret akan tertinggal.
5. **Pesan "selesai"** dibuat di `TrainingSummary` saat render, bukan disimpan sebagai state.
6. **Tidak ada commit** (lihat Global Constraints).
7. **Parameter `line` yang bukan bilangan bulat tak negatif diabaikan** (pemilih tampil), sedangkan bilangan di luar jangkauan menampilkan "Bukaan tidak ditemukan." Spec bagian 2 butir 4 menyebut pesan untuk keduanya; `validateSearch` membuang nilai tak valid sebelum komponen melihatnya, dan pemilih adalah tempat pulih yang wajar. Spec dikoreksi di Tugas 7 langkah 4.

## Struktur berkas

```
scripts/build-eco.mjs                               (ubah) juga menulis public/eco-lines.json
public/eco-lines.json                               (baru, dihasilkan) [eco, nama, pgn] per baris TSV
src/features/openings/lib/buildEco.ts               (ubah) buildLines(rows)
src/features/openings/lib/buildEco.test.ts          (ubah) tes buildLines dan kesegaran eco-lines.json
src/features/game-review/index.ts                   (ubah) ekspor CONFIG, moveLoss, baseLabel, LABEL_META
src/shared/components/board/Board.tsx              (ubah) prop highlight dan resetKey
src/features/opening-trainer/
  index.ts
  lib/lines.ts, lines.test.ts                       loadEcoLines, parseLines, lineToUci, familyOf, groupFamilies, searchLines, autoColor, userSteps, resolveColor
  lib/trainer.ts, trainer.test.ts
  lib/evaluate.ts, evaluate.test.ts
  lib/coach.ts, coach.test.ts
  components/OpeningTrainer.tsx                     pemuat data + pemilih rute (picker atau sesi)
  components/LinePicker.tsx
  components/TrainingSession.tsx
  components/CoachPanel.tsx
  components/TrainingSummary.tsx
src/routes/latihan.tsx                              (baru)
src/shared/components/SiteHeader.tsx                (ubah) tautan Latihan
src/features/home/components/Home.tsx               (ubah) kartu ketiga
src/styles/theme.css                                (ubah) gaya picker, panel coach, grid beranda
```

---

### Task 1: Data jalur `eco-lines.json`

**Files:**
- Modify: `src/features/openings/lib/buildEco.ts` (tambah `EcoLinesData`, `buildLines`)
- Modify: `scripts/build-eco.mjs`
- Create: `public/eco-lines.json` (dihasilkan)
- Test: `src/features/openings/lib/buildEco.test.ts` (tambah)

**Interfaces:**
- Consumes: `EcoRow`, `parseTsv`, `buildEco` yang sudah ada.
- Produces (dipakai Tugas 2):
  - `type EcoLinesData = { version: 1; lines: [string, string, string][] }` (`[eco, nama, pgn]`)
  - `buildLines(rows: EcoRow[]): EcoLinesData` (urutan = urutan baris TSV)
  - Berkas `public/eco-lines.json` = `JSON.stringify(buildLines(semua baris a–e)) + '\n'`.

- [ ] **Step 1: Tulis tes yang gagal**

Di `src/features/openings/lib/buildEco.test.ts`, ubah baris impor menjadi:

```ts
import { buildEco, buildLines, parseTsv } from './buildEco'
```

dan tambahkan di akhir berkas:

```ts
describe('buildLines', () => {
  it('memetakan baris ke [eco, nama, pgn] dengan urutan yang sama', () => {
    const rows = [
      { eco: 'B00', name: "King's Pawn Game", pgn: '1. e4' },
      { eco: 'C60', name: 'Ruy Lopez', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5' },
    ]
    expect(buildLines(rows)).toEqual({
      version: 1,
      lines: [
        ['B00', "King's Pawn Game", '1. e4'],
        ['C60', 'Ruy Lopez', '1. e4 e5 2. Nf3 Nc6 3. Bb5'],
      ],
    })
  })
})

describe('eco-lines.json nyata', () => {
  it('cocok dengan data/eco (bila gagal: jalankan `npm run build-eco`)', () => {
    expect(JSON.stringify(buildLines(real)) + '\n').toBe(read('../../../../public/eco-lines.json'))
  })
  it('jumlah baris sama dengan TSV, dan semua PGN legal (buildEco memutar semuanya)', () => {
    const lines = buildLines(real).lines
    expect(lines).toHaveLength(3865)
    expect(() => buildEco(real)).not.toThrow()
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/openings/lib/buildEco.test.ts`
Expected: FAIL (`buildLines` tidak diekspor).

- [ ] **Step 3: Implementasi `buildLines`**

Di `src/features/openings/lib/buildEco.ts`, tambahkan setelah tipe `EcoData`:

```ts
export type EcoLinesData = {
  version: 1
  /** [eco, nama, pgn] menurut urutan baris TSV (a sampai e). Indeks = id jalur latihan. */
  lines: [string, string, string][]
}
```

dan tambahkan di akhir berkas:

```ts
/** Daftar jalur untuk latihan. PGN tidak diubah; UCI dihitung saat sesi dimulai. Legalitas sudah dijaga `buildEco`. */
export function buildLines(rows: EcoRow[]): EcoLinesData {
  return { version: 1, lines: rows.map((r) => [r.eco, r.name, r.pgn]) }
}
```

- [ ] **Step 4: Skrip build menulis berkas kedua**

Ganti isi `scripts/build-eco.mjs`:

```js
// Membangun public/eco.json dan public/eco-lines.json dari data/eco/*.tsv. Hasilnya dikomit, jadi build aplikasi tidak butuh skrip ini.
// Mengimpor berkas .ts langsung: butuh Node 22.18+ / 23.6+ (type stripping bawaan).
import { readFileSync, writeFileSync } from 'node:fs'
import { buildEco, buildLines, parseTsv } from '../src/features/openings/lib/buildEco.ts'

const rows = [...'abcde'].flatMap((v) => parseTsv(readFileSync(`data/eco/${v}.tsv`, 'utf8')))
const eco = buildEco(rows)
writeFileSync('public/eco.json', JSON.stringify(eco) + '\n')
writeFileSync('public/eco-lines.json', JSON.stringify(buildLines(rows)) + '\n')
console.log(`build-eco: ${rows.length} baris -> ${Object.keys(eco.positions).length} posisi (eco.json), ${rows.length} jalur (eco-lines.json)`)
```

- [ ] **Step 5: Bangun dan jalankan tes**

Run: `npm run build-eco && ls -l public/eco.json public/eco-lines.json && gzip -c public/eco-lines.json | wc -c`
Expected: `build-eco: 3865 baris -> 7983 posisi (eco.json), 3865 jalur (eco-lines.json)`. `eco.json` tidak berubah (1213210 byte). Catat ukuran `eco-lines.json` (mentah dan gzip).

Run: `npx vitest run src/features/openings/lib/buildEco.test.ts && npm run typecheck`
Expected: PASS, tanpa galat tipe.

---

### Task 2: Modul `lines` (muat, keluarga, pencarian, warna)

**Files:**
- Create: `src/features/opening-trainer/lib/lines.ts`
- Test: `src/features/opening-trainer/lib/lines.test.ts`

**Interfaces:**
- Consumes: `EcoLinesData` (Tugas 1), `Color` dari `@/shared/types/chess`.
- Produces (dipakai Tugas 3, 6):
  - `type EcoLine = { id: number; eco: string; name: string; pgn: string; plies: number }`
  - `type Family = { name: string; lines: EcoLine[] }`
  - `parseLines(data: EcoLinesData): EcoLine[]`, `loadEcoLines(): Promise<EcoLine[]>` (fetch `/eco-lines.json`, sekali per sesi, kegagalan tidak disimpan)
  - `lineToUci(pgn: string): string[]`
  - `familyOf(name: string): string`, `groupFamilies(lines: EcoLine[]): Family[]` (terbanyak dulu, lalu nama; varian terpendek dulu)
  - `searchLines(lines: EcoLine[], query: string): EcoLine[]` (nama atau kode ECO, tanpa diakritik dan huruf besar-kecil; query kosong -> `[]`)
  - `autoColor(plies: number): Color` (sisi yang memainkan langkah terakhir: ganjil -> `'w'`), `userSteps(plies: number, color: Color): number`, `resolveColor(plies: number, color?: Color): Color` (warna diminta bila memberi >= 1 langkah, selain itu `autoColor`)

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/opening-trainer/lib/lines.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EcoLinesData } from '@/features/openings/lib/buildEco'
import {
  autoColor, familyOf, groupFamilies, lineToUci, parseLines, resolveColor, searchLines, userSteps,
} from './lines'

const data = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../../public/eco-lines.json', import.meta.url)), 'utf8'),
) as EcoLinesData
const lines = parseLines(data)

describe('parseLines dan lineToUci', () => {
  it('memberi id = indeks dan menghitung ply tanpa nomor langkah', () => {
    const l = parseLines({ version: 1, lines: [['C60', 'Ruy Lopez', '1. e4 e5 2. Nf3 Nc6 3. Bb5']] })[0]
    expect(l).toEqual({ id: 0, eco: 'C60', name: 'Ruy Lopez', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5', plies: 5 })
  })
  it('lineToUci mengubah SAN menjadi UCI, termasuk roke', () => {
    expect(lineToUci('1. e4 e5 2. Nf3 Nc6 3. Bb5')).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'])
    expect(lineToUci('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O').at(-1)).toBe('e1g1')
  })
  it('data nyata: 3865 jalur, id berurutan', () => {
    expect(lines).toHaveLength(3865)
    expect(lines.every((l, i) => l.id === i && l.plies >= 1)).toBe(true)
  })
})

describe('keluarga', () => {
  it('familyOf: teks sebelum ":" pertama, atau seluruh nama', () => {
    expect(familyOf('Ruy Lopez: Closed, Breyer Defense')).toBe('Ruy Lopez')
    expect(familyOf('Polish Opening, with d5')).toBe('Polish Opening, with d5')
    expect(familyOf('Kádas Opening: Kádas Gambit')).toBe('Kádas Opening')
  })
  it('groupFamilies: terbanyak dulu, varian terpendek dulu', () => {
    const fams = groupFamilies(lines)
    expect(fams).toHaveLength(149)
    expect(fams[0].name).toBe('Sicilian Defense')
    expect(fams[0].lines).toHaveLength(400)
    expect(fams.every((f, i) => i === 0 || fams[i - 1].lines.length >= f.lines.length)).toBe(true)
    const ruy = fams.find((f) => f.name === 'Ruy Lopez')!
    expect(ruy.lines[0].name).toBe('Ruy Lopez') // varian terpendek (5 ply) di depan
    expect(ruy.lines.every((l, i) => i === 0 || ruy.lines[i - 1].plies <= l.plies)).toBe(true)
  })
})

describe('searchLines', () => {
  it('query kosong -> tidak ada hasil', () => {
    expect(searchLines(lines, '')).toEqual([])
    expect(searchLines(lines, '   ')).toEqual([])
  })
  it('tidak peka huruf besar-kecil dan diakritik', () => {
    const hits = searchLines(lines, 'kadas')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((l) => /k[aá]das/i.test(l.name))).toBe(true)
  })
  it('mencari kode ECO', () => {
    const hits = searchLines(lines, 'c60')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((l) => l.eco === 'C60')).toBe(true)
    expect(hits.some((l) => l.name === 'Ruy Lopez')).toBe(true)
  })
  it('tanpa kecocokan -> kosong', () => {
    expect(searchLines(lines, 'zzzzqq')).toEqual([])
  })
})

describe('warna', () => {
  it('autoColor: sisi yang memainkan langkah terakhir', () => {
    expect(autoColor(1)).toBe('w')
    expect(autoColor(2)).toBe('b')
    expect(autoColor(5)).toBe('w')
  })
  it('userSteps: jumlah langkah pengguna per warna', () => {
    expect(userSteps(5, 'w')).toBe(3)
    expect(userSteps(5, 'b')).toBe(2)
    expect(userSteps(1, 'b')).toBe(0)
    expect(userSteps(1, 'w')).toBe(1)
  })
  it('resolveColor: warna diminta bila memberi langkah, selain itu otomatis', () => {
    expect(resolveColor(5, 'b')).toBe('b')
    expect(resolveColor(1, 'b')).toBe('w') // nol langkah untuk hitam -> otomatis
    expect(resolveColor(4)).toBe('b')
    expect(resolveColor(3, undefined)).toBe('w')
  })
})

describe('loadEcoLines', () => {
  const small: EcoLinesData = { version: 1, lines: [['A00', 'Amar Opening', '1. Nh3']] }
  const ok = () => ({ ok: true, status: 200, json: async () => small })
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('memuat sekali per sesi dan memetakan ke EcoLine', async () => {
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEcoLines } = await import('./lines')
    const a = loadEcoLines()
    expect(loadEcoLines()).toBe(a)
    expect(await a).toEqual([{ id: 0, eco: 'A00', name: 'Amar Opening', pgn: '1. Nh3', plies: 1 }])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/eco-lines.json')
  })
  it('kegagalan tidak disimpan', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEcoLines } = await import('./lines')
    await expect(loadEcoLines()).rejects.toThrowError('offline')
    expect(await loadEcoLines()).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it('respons non-OK dianggap gagal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })))
    const { loadEcoLines } = await import('./lines')
    await expect(loadEcoLines()).rejects.toThrowError(/404/)
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/opening-trainer/lib/lines.test.ts`
Expected: FAIL, tidak bisa menemukan `./lines`.

- [ ] **Step 3: Implementasi**

`src/features/opening-trainer/lib/lines.ts`:

```ts
import { Chess } from 'chess.js'
import type { EcoLinesData } from '@/features/openings/lib/buildEco'
import type { Color } from '@/shared/types/chess'

export type EcoLine = { id: number; eco: string; name: string; pgn: string; plies: number }
export type Family = { name: string; lines: EcoLine[] }

const tokens = (pgn: string) => pgn.split(/\s+/).filter((t) => t && !/^\d+\.(\.\.)?$/.test(t))

export function parseLines(data: EcoLinesData): EcoLine[] {
  return data.lines.map(([eco, name, pgn], id) => ({ id, eco, name, pgn, plies: tokens(pgn).length }))
}

/** PGN jalur -> langkah UCI. Dipanggil hanya untuk satu jalur terpilih. */
export function lineToUci(pgn: string): string[] {
  const chess = new Chess()
  return tokens(pgn).map((san) => {
    const m = chess.move(san)
    return m.from + m.to + (m.promotion ?? '')
  })
}

export const familyOf = (name: string) => name.split(':')[0].trim()

/** Keluarga terbanyak dulu (lalu nama); di dalam keluarga, varian terpendek dulu. */
export function groupFamilies(lines: EcoLine[]): Family[] {
  const map = new Map<string, EcoLine[]>()
  for (const l of lines) {
    const f = familyOf(l.name)
    let arr = map.get(f)
    if (!arr) map.set(f, (arr = []))
    arr.push(l)
  }
  return [...map]
    .map(([name, ls]) => ({ name, lines: ls.sort((a, b) => a.plies - b.plies || a.name.localeCompare(b.name)) }))
    .sort((a, b) => b.lines.length - a.lines.length || a.name.localeCompare(b.name))
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Mencari nama atau kode ECO, tanpa diakritik dan huruf besar-kecil. Query kosong -> []. */
export function searchLines(lines: EcoLine[], query: string): EcoLine[] {
  const q = fold(query.trim())
  if (!q) return []
  return lines.filter((l) => fold(l.name).includes(q) || fold(l.eco).includes(q))
}

/** Sisi yang memainkan langkah terakhir jalur (jumlah ply ganjil -> putih). */
export const autoColor = (plies: number): Color => (plies % 2 === 1 ? 'w' : 'b')

export const userSteps = (plies: number, color: Color): number =>
  color === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2)

/** Warna yang diminta bila memberi pengguna minimal satu langkah; selain itu otomatis. */
export const resolveColor = (plies: number, color?: Color): Color =>
  color && userSteps(plies, color) > 0 ? color : autoColor(plies)

let cached: Promise<EcoLine[]> | null = null

/** Memuat `/eco-lines.json` sekali per sesi. Kegagalan tidak disimpan, jadi pemanggilan berikutnya mencoba lagi. */
export function loadEcoLines(): Promise<EcoLine[]> {
  if (!cached) {
    const p = fetch('/eco-lines.json')
      .then((r) => {
        if (!r.ok) throw new Error(`eco-lines.json: HTTP ${r.status}`)
        return r.json() as Promise<EcoLinesData>
      })
      .then(parseLines)
    p.catch(() => {
      if (cached === p) cached = null
    })
    cached = p
  }
  return cached
}
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/opening-trainer/lib/lines.test.ts && npm run typecheck`
Expected: PASS, tanpa galat tipe. Bila `toHaveLength(149)` atau `400` gagal, jangan ubah angka tanpa memeriksa: cetak `fams.length` dan 5 keluarga teratas, lalu sesuaikan tes dengan data nyata beserta catatan di spec.

---

### Task 3: Mesin sesi `trainer`

**Files:**
- Create: `src/features/opening-trainer/lib/trainer.ts`
- Test: `src/features/opening-trainer/lib/trainer.test.ts`

**Interfaces:**
- Consumes: tipe `Eco` dari `@/features/openings` (hanya `nextMoves`), `Color`.
- Produces (dipakai Tugas 5, 6):
  - `type StepResult = 'bersih' | 'petunjuk' | 'salah'`, `type Judgement = 'benar' | 'teori-lain' | 'luar-teori'`
  - `type TrainerState = { line: string[]; userColor: Color; ply: number; hintLevel: 0 | 1 | 2; wrong: number; results: StepResult[] }`
  - `startTrainer(line: string[], userColor: Color): TrainerState`
  - `isFinished(s)`, `isUserTurn(s)`, `opponentMove(s): string | null`, `expectedMove(s): string | null`, `fenAt(s): string`
  - `judge(s, uci: string, eco: Pick<Eco, 'nextMoves'>): Judgement`
  - `playOpponent(s)`, `playCorrect(s)`, `playWrong(s)`, `askHint(s)`, `reveal(s)` (semuanya tidak mengubah masukan; bila dipanggil pada saat yang salah mengembalikan `s` yang sama persis)
  - `summary(s): { total: number; bersih: number; petunjuk: number; salah: number; wrongSteps: number[] }` (`wrongSteps` = indeks langkah pengguna, 0-based)
  - `userStepPly(s, step: number): number` (ply 0-based dari langkah pengguna ke-`step`), `sanAt(line: string[], ply: number): string`, `sanOf(fen: string, uci: string): string`, `parseUci(uci: string): { from: string; to: string; promotion?: string }`

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/opening-trainer/lib/trainer.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { EcoData } from '@/features/openings/lib/buildEco'
import { createEco } from '@/features/openings/lib/eco'
import {
  askHint, expectedMove, fenAt, isFinished, isUserTurn, judge, opponentMove, playCorrect, playOpponent,
  playWrong, reveal, sanAt, sanOf, startTrainer, summary, userStepPly, type TrainerState,
} from './trainer'

const eco = createEco(
  JSON.parse(readFileSync(fileURLToPath(new URL('../../../../public/eco.json', import.meta.url)), 'utf8')) as EcoData,
)
const RUY = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] // 1. e4 e5 2. Nf3 Nc6 3. Bb5
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

function autoplay(s: TrainerState): TrainerState {
  while (!isFinished(s)) s = isUserTurn(s) ? playCorrect(s) : playOpponent(s)
  return s
}

describe('mulai', () => {
  it('putih: giliran pengguna, langkah diharapkan e2e4, tidak ada langkah lawan', () => {
    const s = startTrainer(RUY, 'w')
    expect(isUserTurn(s)).toBe(true)
    expect(expectedMove(s)).toBe('e2e4')
    expect(opponentMove(s)).toBeNull()
    expect(fenAt(s)).toBe(START_FEN)
  })
  it('hitam: lawan melangkah dulu', () => {
    let s = startTrainer(RUY, 'b')
    expect(isUserTurn(s)).toBe(false)
    expect(opponentMove(s)).toBe('e2e4')
    expect(expectedMove(s)).toBeNull()
    s = playOpponent(s)
    expect(isUserTurn(s)).toBe(true)
    expect(expectedMove(s)).toBe('e7e5')
  })
})

describe('hasil per langkah', () => {
  it('semua benar tanpa bantuan -> semua bersih (putih: 3 langkah, hitam: 2 langkah)', () => {
    expect(summary(autoplay(startTrainer(RUY, 'w')))).toEqual({ total: 3, bersih: 3, petunjuk: 0, salah: 0, wrongSteps: [] })
    expect(summary(autoplay(startTrainer(RUY, 'b')))).toEqual({ total: 2, bersih: 2, petunjuk: 0, salah: 0, wrongSteps: [] })
  })

  it('salah lalu benar -> salah, dan penghitung salah direset untuk langkah berikutnya', () => {
    let s = startTrainer(RUY, 'w')
    s = playCorrect(s) // e4
    s = playOpponent(s) // e5
    s = playWrong(s)
    s = playWrong(s)
    s = playCorrect(s) // Nf3
    expect(s.results).toEqual(['bersih', 'salah'])
    expect(s.wrong).toBe(0)
    expect(summary(autoplay(s))).toEqual({ total: 3, bersih: 2, petunjuk: 0, salah: 1, wrongSteps: [1] })
  })

  it('petunjuk lalu benar -> petunjuk; tingkat naik sampai 2 dan direset tiap langkah', () => {
    let s = startTrainer(RUY, 'w')
    expect(s.hintLevel).toBe(0)
    s = askHint(s)
    expect(s.hintLevel).toBe(1)
    s = askHint(s)
    s = askHint(s)
    expect(s.hintLevel).toBe(2)
    s = playCorrect(s)
    expect(s.results).toEqual(['petunjuk'])
    expect(s.hintLevel).toBe(0)
  })

  it('salah langkah menang atas petunjuk', () => {
    let s = startTrainer(RUY, 'w')
    s = askHint(playWrong(s))
    expect(playCorrect(s).results).toEqual(['salah'])
  })

  it('reveal memainkan langkah yang benar, menandai salah, dan maju', () => {
    const s = reveal(startTrainer(RUY, 'w'))
    expect(s.ply).toBe(1)
    expect(s.results).toEqual(['salah'])
    expect(s.hintLevel).toBe(0)
  })
})

describe('judge (data ECO nyata)', () => {
  it('benar, teori lain, dan di luar teori', () => {
    const white = startTrainer(RUY, 'w')
    expect(judge(white, 'e2e4', eco)).toBe('benar')
    expect(judge(white, 'd2d4', eco)).toBe('teori-lain')
    // Hitam setelah 1.e4: e7e5 jalur, c7c5 teori lain (Sicilian), b7b5 tidak ada di data.
    const black = playOpponent(startTrainer(RUY, 'b'))
    expect(judge(black, 'e7e5', eco)).toBe('benar')
    expect(judge(black, 'c7c5', eco)).toBe('teori-lain')
    expect(judge(black, 'b7b5', eco)).toBe('luar-teori')
  })
})

describe('penjaga keadaan', () => {
  it('fungsi pengguna pada giliran lawan atau setelah selesai mengembalikan keadaan yang sama', () => {
    const opp = startTrainer(RUY, 'b')
    expect(playCorrect(opp)).toBe(opp)
    expect(playWrong(opp)).toBe(opp)
    expect(askHint(opp)).toBe(opp)
    expect(reveal(opp)).toBe(opp)
    const done = autoplay(startTrainer(RUY, 'w'))
    expect(isFinished(done)).toBe(true)
    expect(playOpponent(done)).toBe(done)
    expect(playCorrect(done)).toBe(done)
    expect(expectedMove(done)).toBeNull()
  })
  it('playOpponent pada giliran pengguna tidak melakukan apa-apa', () => {
    const s = startTrainer(RUY, 'w')
    expect(playOpponent(s)).toBe(s)
  })
  it('jalur satu ply untuk putih: satu langkah, lalu selesai', () => {
    const s = playCorrect(startTrainer(['g1h3'], 'w'))
    expect(isFinished(s)).toBe(true)
    expect(summary(s).total).toBe(1)
  })
})

describe('bantu', () => {
  it('userStepPly: ply 0-based langkah pengguna', () => {
    const w = startTrainer(RUY, 'w')
    const b = startTrainer(RUY, 'b')
    expect([0, 1, 2].map((i) => userStepPly(w, i))).toEqual([0, 2, 4])
    expect([0, 1].map((i) => userStepPly(b, i))).toEqual([1, 3])
  })
  it('sanAt dan sanOf', () => {
    expect(sanAt(RUY, 0)).toBe('e4')
    expect(sanAt(RUY, 2)).toBe('Nf3')
    expect(sanAt(RUY, 4)).toBe('Bb5')
    expect(sanOf(START_FEN, 'g1f3')).toBe('Nf3')
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/opening-trainer/lib/trainer.test.ts`
Expected: FAIL, tidak bisa menemukan `./trainer`.

- [ ] **Step 3: Implementasi**

`src/features/opening-trainer/lib/trainer.ts`:

```ts
import { Chess } from 'chess.js'
import type { Eco } from '@/features/openings'
import type { Color } from '@/shared/types/chess'

export type StepResult = 'bersih' | 'petunjuk' | 'salah'
export type Judgement = 'benar' | 'teori-lain' | 'luar-teori'

export type TrainerState = {
  /** Seluruh jalur dalam UCI. */
  line: string[]
  userColor: Color
  /** Jumlah langkah yang sudah dimainkan (0..line.length). */
  ply: number
  /** Tingkat petunjuk pada langkah pengguna saat ini; direset tiap langkah. */
  hintLevel: 0 | 1 | 2
  /** Jumlah salah langkah pada langkah pengguna saat ini. */
  wrong: number
  /** Satu hasil per langkah pengguna yang sudah selesai. */
  results: StepResult[]
}

export const parseUci = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

export const startTrainer = (line: string[], userColor: Color): TrainerState => ({
  line, userColor, ply: 0, hintLevel: 0, wrong: 0, results: [],
})

export const isFinished = (s: TrainerState) => s.ply >= s.line.length
/** Ply genap = giliran putih. */
export const isUserTurn = (s: TrainerState) => !isFinished(s) && (s.ply % 2 === 0 ? 'w' : 'b') === s.userColor
export const opponentMove = (s: TrainerState) => (!isFinished(s) && !isUserTurn(s) ? s.line[s.ply] : null)
export const expectedMove = (s: TrainerState) => (isUserTurn(s) ? s.line[s.ply] : null)

export function fenAt(s: TrainerState): string {
  const chess = new Chess()
  for (const u of s.line.slice(0, s.ply)) chess.move(parseUci(u))
  return chess.fen()
}

export function judge(s: TrainerState, uci: string, eco: Pick<Eco, 'nextMoves'>): Judgement {
  if (uci === expectedMove(s)) return 'benar'
  const epd = fenAt(s).split(' ').slice(0, 4).join(' ')
  return eco.nextMoves(epd).includes(uci) ? 'teori-lain' : 'luar-teori'
}

const advance = (s: TrainerState, result: StepResult): TrainerState => ({
  ...s, ply: s.ply + 1, hintLevel: 0, wrong: 0, results: [...s.results, result],
})

export const playOpponent = (s: TrainerState): TrainerState =>
  opponentMove(s) === null ? s : { ...s, ply: s.ply + 1 }

export const playCorrect = (s: TrainerState): TrainerState =>
  !isUserTurn(s) ? s : advance(s, s.wrong > 0 ? 'salah' : s.hintLevel > 0 ? 'petunjuk' : 'bersih')

export const playWrong = (s: TrainerState): TrainerState => (!isUserTurn(s) ? s : { ...s, wrong: s.wrong + 1 })

export const askHint = (s: TrainerState): TrainerState =>
  !isUserTurn(s) ? s : { ...s, hintLevel: Math.min(2, s.hintLevel + 1) as 1 | 2 }

/** "Tampilkan langkah": memainkan langkah yang benar dan menghitungnya sebagai salah. */
export const reveal = (s: TrainerState): TrainerState => (!isUserTurn(s) ? s : advance(s, 'salah'))

export function summary(s: TrainerState) {
  const count = (r: StepResult) => s.results.filter((x) => x === r).length
  return {
    total: s.results.length,
    bersih: count('bersih'),
    petunjuk: count('petunjuk'),
    salah: count('salah'),
    wrongSteps: s.results.flatMap((r, i) => (r === 'salah' ? [i] : [])),
  }
}

/** Ply 0-based dari langkah pengguna ke-`step`. */
export const userStepPly = (s: TrainerState, step: number) => (s.userColor === 'w' ? 0 : 1) + 2 * step

/** SAN dari langkah `line[ply]` dalam konteks langkah-langkah sebelumnya. */
export function sanAt(line: string[], ply: number): string {
  const chess = new Chess()
  for (const u of line.slice(0, ply)) chess.move(parseUci(u))
  return chess.move(parseUci(line[ply])).san
}

export const sanOf = (fen: string, uci: string): string => new Chess(fen).move(parseUci(uci)).san
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/opening-trainer/lib/trainer.test.ts && npm run typecheck`
Expected: PASS, tanpa galat tipe.

---

### Task 4: Penilai langkah `evaluate` dan ekspor dari game-review

**Files:**
- Modify: `src/features/game-review/index.ts`
- Create: `src/features/opening-trainer/lib/evaluate.ts`
- Test: `src/features/opening-trainer/lib/evaluate.test.ts`

**Interfaces:**
- Consumes: `Engine`, `abortError` dari `@/shared/engine/engine`; `moveLoss`, `baseLabel` dari `game-review/lib/classify`; `CONFIG` dari `game-review/lib/config`; `MoveLabel`, `MoveEval`.
- Produces (dipakai Tugas 5, 6):
  - Barrel `@/features/game-review` mengekspor tambahan: `CONFIG`, `baseLabel`, `moveLoss`, `LABEL_META`.
  - `type Deviation = { label: MoveLabel; loss: number; best: string; isBest: boolean }` (`best` = SAN langkah terbaik engine, `loss` = penurunan peluang menang dalam poin persen)
  - `evaluateDeviation(engine: Engine, fenBefore: string, uci: string): Promise<Deviation | null>`: depth `CONFIG.depth.min`, `multiPv: 1`; posisi akhir game (skakmat/remis) tidak dikirim ke engine; galat engine selain `AbortError` -> `null`; `AbortError` diteruskan.

- [ ] **Step 1: Ekspor dari barrel game-review**

Ganti isi `src/features/game-review/index.ts`:

```ts
export { ReviewWorkbench } from './components/ReviewWorkbench'
export { baseLabel, moveLoss } from './lib/classify'
export { CONFIG } from './lib/config'
export { browserStorage, listGames, removeGame } from './lib/history'
export type { SavedGame } from './lib/history'
export { LABEL_META } from './lib/labelMeta'
```

- [ ] **Step 2: Tulis tes yang gagal**

`src/features/opening-trainer/lib/evaluate.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { abortError, type Engine } from '@/shared/engine/engine'
import type { PositionEval } from '@/shared/types/chess'
import { evaluateDeviation } from './evaluate'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
// 1. f3 e5 2. g4, hitam bisa memberi skakmat dengan Qh4#.
const BEFORE_MATE = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'

const pe = (cp: number, pv: string[] = []): PositionEval => ({ fen: 'x', lines: [{ eval: { cp }, pv }] })

/** Engine palsu yang menjawab berurutan; mencatat FEN yang dianalisis. */
function scripted(...results: (PositionEval | Error)[]): Engine & { calls: { fen: string; depth: number; multiPv: number }[] } {
  const calls: { fen: string; depth: number; multiPv: number }[] = []
  return {
    calls,
    analyze: async (o) => {
      calls.push({ fen: o.fen, depth: o.depth, multiPv: o.multiPv })
      const r = results.shift()!
      if (r instanceof Error) throw r
      return r
    },
    stop: () => {},
    dispose: () => {},
  }
}

describe('evaluateDeviation', () => {
  // Putih bermain h2h4 dari posisi awal; terbaik menurut engine: e2e4. Eval sebelum: +30.
  it.each([
    [10, 'excellent'],
    [-10, 'good'],
    [-60, 'inaccuracy'],
    [-120, 'mistake'],
    [-400, 'blunder'],
  ] as const)('eval sesudah %i cp -> label %s', async (after, label) => {
    const engine = scripted(pe(30, ['e2e4']), pe(after))
    const r = await evaluateDeviation(engine, START, 'h2h4')
    expect(r).toMatchObject({ label, best: 'e4', isBest: false })
    expect(r!.loss).toBeGreaterThan(0)
  })

  it('memakai depth minimum, multiPv 1, dan menganalisis posisi sebelum lalu sesudah langkah', async () => {
    const engine = scripted(pe(30, ['e2e4']), pe(-120))
    await evaluateDeviation(engine, START, 'h2h4')
    expect(engine.calls).toHaveLength(2)
    expect(engine.calls[0]).toEqual({ fen: START, depth: 12, multiPv: 1 })
    expect(engine.calls[1].fen.split(' ')[1]).toBe('b') // giliran hitam setelah h4
    expect(engine.calls[1].multiPv).toBe(1)
  })

  it('langkah terbaik engine: label best, isBest true, kehilangan hampir nol', async () => {
    const engine = scripted(pe(30, ['h2h4']), pe(30))
    const r = await evaluateDeviation(engine, START, 'h2h4')
    expect(r).toMatchObject({ label: 'best', best: 'h4', isBest: true })
    expect(r!.loss).toBeLessThan(0.5)
  })

  it('pv kosong: langkah dianggap terbaik', async () => {
    const r = await evaluateDeviation(scripted(pe(30), pe(30)), START, 'h2h4')
    expect(r).toMatchObject({ label: 'best', isBest: true })
  })

  it('hitam yang melangkah: kerugian dihitung dari sudut pandang hitam', async () => {
    // Eval selalu dari sudut pandang putih: sesudah h7h5 menjadi +150 (buruk bagi hitam).
    const r = await evaluateDeviation(scripted(pe(30, ['e7e5']), pe(150)), AFTER_E4, 'h7h5')
    expect(r).toMatchObject({ label: 'mistake', best: 'e5', isBest: false })
    expect(r!.loss).toBeGreaterThan(10)
    expect(r!.loss).toBeLessThanOrEqual(20)
  })

  it('langkah yang memberi skakmat: posisi akhir tidak dikirim ke engine', async () => {
    const engine = scripted(pe(-300, ['d8h4']))
    const r = await evaluateDeviation(engine, BEFORE_MATE, 'd8h4')
    expect(engine.calls).toHaveLength(1)
    expect(r).toMatchObject({ label: 'best', best: 'Qh4#', isBest: true })
    expect(r!.loss).toBe(0)
  })

  it('galat engine biasa -> null; AbortError diteruskan', async () => {
    expect(await evaluateDeviation(scripted(new Error('boom')), START, 'h2h4')).toBeNull()
    await expect(evaluateDeviation(scripted(abortError()), START, 'h2h4')).rejects.toMatchObject({ name: 'AbortError' })
  })
})
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/opening-trainer/lib/evaluate.test.ts`
Expected: FAIL, tidak bisa menemukan `./evaluate`.

- [ ] **Step 4: Implementasi**

`src/features/opening-trainer/lib/evaluate.ts`:

```ts
import { Chess } from 'chess.js'
import { baseLabel, CONFIG, moveLoss } from '@/features/game-review'
import type { Engine } from '@/shared/engine/engine'
import type { MoveEval, MoveLabel } from '@/shared/types/chess'
import { parseUci } from './trainer'

export type Deviation = {
  label: MoveLabel
  /** Penurunan peluang menang bagi pemain yang melangkah, dalam poin persen. */
  loss: number
  /** Langkah terbaik menurut engine, dalam SAN. */
  best: string
  isBest: boolean
}

/**
 * Menilai langkah di luar teori: dua analisis (sebelum dan sesudah langkah) dengan rumus yang sama seperti review.
 * Mengembalikan null bila engine gagal; AbortError diteruskan agar pembatalan terdeteksi pemanggil.
 */
export async function evaluateDeviation(engine: Engine, fenBefore: string, uci: string): Promise<Deviation | null> {
  const game = new Chess(fenBefore)
  const color = game.turn()
  try {
    const before = await engine.analyze({ fen: fenBefore, depth: CONFIG.depth.min, multiPv: 1 })
    const bestUci = before.lines[0].pv[0] ?? uci
    const best = new Chess(fenBefore).move(parseUci(bestUci)).san

    game.move(parseUci(uci))
    let afterEval: MoveEval
    if (game.isCheckmate()) afterEval = { mate: color === 'w' ? 1 : -1 } // posisi akhir tidak dikirim ke engine
    else if (game.isGameOver()) afterEval = { cp: 0 }
    else afterEval = (await engine.analyze({ fen: game.fen(), depth: CONFIG.depth.min, multiPv: 1 })).lines[0].eval

    const loss = moveLoss(before.lines[0].eval, afterEval, color)
    const isBest = uci === bestUci
    return { label: baseLabel(loss, isBest), loss, best, isBest }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return null
  }
}
```

- [ ] **Step 5: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/opening-trainer/lib/evaluate.test.ts && npm test && npm run typecheck`
Expected: PASS seluruhnya, tanpa galat tipe. (Tes `it.each` memakai ambang `CONFIG.thresholds`: excellent <= 2, good <= 5, inaccuracy <= 10, mistake <= 20. Bila satu label bergeser, periksa nilai cp di tabel, bukan ambangnya.)

---

### Task 5: Pembuat pesan `coach`

**Files:**
- Create: `src/features/opening-trainer/lib/coach.ts`
- Test: `src/features/opening-trainer/lib/coach.test.ts`

**Interfaces:**
- Consumes: `Deviation` (Tugas 4), `LABEL_META` dari `@/features/game-review`.
- Produces (dipakai Tugas 6):
  - `type CoachEvent = { kind: 'start'; name: string; steps: number } | { kind: 'correct'; san: string } | { kind: 'alternate'; san: string; opening: string | null } | { kind: 'judging' } | { kind: 'offTheory'; san: string; deviation: Deviation | null } | { kind: 'hint'; level: 1 | 2 } | { kind: 'reveal'; san: string } | { kind: 'finished'; bersih: number; total: number; opening: string | null }`
  - `coachMessage(e: CoachEvent): string`

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/opening-trainer/lib/coach.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { coachMessage } from './coach'

describe('coachMessage', () => {
  it('mulai', () => {
    expect(coachMessage({ kind: 'start', name: 'Ruy Lopez', steps: 3 })).toBe('Latihan Ruy Lopez: 3 langkah untukmu.')
  })
  it('benar', () => {
    expect(coachMessage({ kind: 'correct', san: 'Nf3' })).toBe('Benar: Nf3.')
  })
  it('teori lain, dengan dan tanpa nama bukaan', () => {
    expect(coachMessage({ kind: 'alternate', san: 'Nc3', opening: 'Vienna Game' })).toBe(
      'Nc3 juga langkah teori (Vienna Game), tetapi bukan jalur ini. Coba lagi.',
    )
    expect(coachMessage({ kind: 'alternate', san: 'Nc3', opening: null })).toBe(
      'Nc3 juga langkah teori, tetapi bukan jalur ini. Coba lagi.',
    )
  })
  it('sedang menilai', () => {
    expect(coachMessage({ kind: 'judging' })).toBe('Coach sedang menilai…')
  })
  it('di luar teori, dinilai: label, penurunan dibulatkan, dan langkah yang lebih baik', () => {
    expect(
      coachMessage({
        kind: 'offTheory', san: 'h5',
        deviation: { label: 'mistake', loss: 13.6, best: 'Nf3', isBest: false },
      }),
    ).toBe('h5 keluar dari teori. Stockfish menilainya Mistake (peluang menang turun ±14%). Langkah yang lebih baik: Nf3. Coba lagi.')
  })
  it('di luar teori, langkah terbaik engine', () => {
    expect(
      coachMessage({
        kind: 'offTheory', san: 'Nf3',
        deviation: { label: 'best', loss: 0, best: 'Nf3', isBest: true },
      }),
    ).toBe('Nf3 keluar dari teori. Langkah kuat menurut Stockfish, tetapi bukan teori jalur ini. Coba lagi.')
  })
  it('di luar teori, engine tidak tersedia', () => {
    expect(coachMessage({ kind: 'offTheory', san: 'h5', deviation: null })).toBe('h5 bukan langkah teori. Coba lagi.')
  })
  it('petunjuk dua tingkat', () => {
    expect(coachMessage({ kind: 'hint', level: 1 })).toBe('Coba gerakkan bidak di petak yang disorot.')
    expect(coachMessage({ kind: 'hint', level: 2 })).toBe('Langkahnya ditunjukkan panah.')
  })
  it('tampilkan langkah', () => {
    expect(coachMessage({ kind: 'reveal', san: 'Bb5' })).toBe('Langkah jalur ini: Bb5.')
  })
  it('selesai, dengan dan tanpa nama bukaan', () => {
    expect(coachMessage({ kind: 'finished', bersih: 2, total: 3, opening: 'Ruy Lopez' })).toBe(
      'Jalur selesai: Ruy Lopez. 2 dari 3 langkah benar tanpa bantuan.',
    )
    expect(coachMessage({ kind: 'finished', bersih: 0, total: 1, opening: null })).toBe(
      'Jalur selesai. 0 dari 1 langkah benar tanpa bantuan.',
    )
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/opening-trainer/lib/coach.test.ts`
Expected: FAIL, tidak bisa menemukan `./coach`.

- [ ] **Step 3: Implementasi**

`src/features/opening-trainer/lib/coach.ts`:

```ts
import { LABEL_META } from '@/features/game-review'
import type { Deviation } from './evaluate'

export type CoachEvent =
  | { kind: 'start'; name: string; steps: number }
  | { kind: 'correct'; san: string }
  | { kind: 'alternate'; san: string; opening: string | null }
  | { kind: 'judging' }
  | { kind: 'offTheory'; san: string; deviation: Deviation | null }
  | { kind: 'hint'; level: 1 | 2 }
  | { kind: 'reveal'; san: string }
  | { kind: 'finished'; bersih: number; total: number; opening: string | null }

/** Templat tetap: hanya nama bukaan, label, angka, dan SAN. Tidak ada penjelasan teori karangan. */
export function coachMessage(e: CoachEvent): string {
  switch (e.kind) {
    case 'start':
      return `Latihan ${e.name}: ${e.steps} langkah untukmu.`
    case 'correct':
      return `Benar: ${e.san}.`
    case 'alternate':
      return `${e.san} juga langkah teori${e.opening ? ` (${e.opening})` : ''}, tetapi bukan jalur ini. Coba lagi.`
    case 'judging':
      return 'Coach sedang menilai…'
    case 'offTheory': {
      const d = e.deviation
      if (!d) return `${e.san} bukan langkah teori. Coba lagi.`
      if (d.isBest) return `${e.san} keluar dari teori. Langkah kuat menurut Stockfish, tetapi bukan teori jalur ini. Coba lagi.`
      return `${e.san} keluar dari teori. Stockfish menilainya ${LABEL_META[d.label].name} (peluang menang turun ±${Math.round(d.loss)}%). Langkah yang lebih baik: ${d.best}. Coba lagi.`
    }
    case 'hint':
      return e.level === 1 ? 'Coba gerakkan bidak di petak yang disorot.' : 'Langkahnya ditunjukkan panah.'
    case 'reveal':
      return `Langkah jalur ini: ${e.san}.`
    case 'finished':
      return `Jalur selesai${e.opening ? `: ${e.opening}` : ''}. ${e.bersih} dari ${e.total} langkah benar tanpa bantuan.`
  }
}
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/opening-trainer && npm run typecheck`
Expected: PASS (lines, trainer, evaluate, coach), tanpa galat tipe.

---

### Task 6: UI latihan (papan, sesi, coach, pemilih, rute)

**Files:**
- Modify: `src/shared/components/board/Board.tsx` (prop `highlight`, `resetKey`)
- Create: `src/features/opening-trainer/components/CoachPanel.tsx`
- Create: `src/features/opening-trainer/components/TrainingSummary.tsx`
- Create: `src/features/opening-trainer/components/TrainingSession.tsx`
- Create: `src/features/opening-trainer/components/LinePicker.tsx`
- Create: `src/features/opening-trainer/components/OpeningTrainer.tsx`
- Create: `src/features/opening-trainer/index.ts`
- Create: `src/routes/latihan.tsx`
- Modify: `src/styles/theme.css` (gaya latihan, grid beranda)
- Modify: `src/routeTree.gen.ts` (dibuat ulang otomatis oleh dev server atau build)

**Interfaces:**
- Consumes: semua dari Tugas 2–5; `Board` (interaktif), `OpeningBadge`, `loadEco`, `Eco`, `createBrowserEngine`, `whenVisible`, `Button`.
- Produces: rute `/latihan` dengan search `{ line?: number; color?: 'w' | 'b' }`; `OpeningTrainer({ lineId, color })`; prop `Board.highlight?: string` (petak) dan `Board.resetKey?: number`.

- [ ] **Step 1: `Board` mendapat `highlight` dan `resetKey`**

Di `src/shared/components/board/Board.tsx`:

Tambahkan ke `type Props`, setelah `interactive`:

```ts
  /** Petak yang disorot sebagai petunjuk (lingkaran kuning). */
  highlight?: string
  /** Naikkan nilainya untuk memaksa papan memulihkan posisi dari `fen` (mis. setelah langkah ditolak). */
  resetKey?: number
```

Ganti baris tanda tangan fungsi:

```tsx
export function Board({ fen, lastMove, bestMove, orientation = 'white', check, interactive, highlight, resetKey }: Props) {
```

Ganti isi efek kedua (yang memanggil `api.current?.set`) menjadi:

```tsx
  useEffect(() => {
    const best = bestMove ? squares(bestMove) : null
    const shapes: DrawShape[] = []
    if (best) shapes.push(isKnightMove(best) ? knightArrow(best, orientation) : { orig: best[0], dest: best[1], brush: 'green' })
    if (highlight) shapes.push({ orig: highlight as Key, brush: 'yellow' })
    api.current?.set({
      fen,
      orientation,
      check: checked,
      movable: { dests: dests ?? new Map() },
      lastMove: lastMove ? squares(lastMove) : undefined,
      drawable: { autoShapes: shapes },
    })
  }, [fen, lastMove, bestMove, orientation, checked, dests, highlight, resetKey])
```

Run: `npm run typecheck`
Expected: tanpa galat (review dan explorer tidak memakai prop baru, jadi perilakunya tidak berubah).

- [ ] **Step 2: `CoachPanel`**

`src/features/opening-trainer/components/CoachPanel.tsx`:

```tsx
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Opening } from '@/shared/types/chess'

type Props = {
  opening: Opening | null
  /** Langkah pengguna saat ini (1-based) dan jumlah seluruhnya. */
  step: number
  total: number
  message: string
  judging: boolean
  canAct: boolean
  onHint: () => void
  onReveal: () => void
  onRestart: () => void
}

export function CoachPanel({ opening, step, total, message, judging, canAct, onHint, onReveal, onRestart }: Props) {
  return (
    <div className="card coach-panel">
      <div className="coach-head">
        {opening && <OpeningBadge opening={opening} />}
        <span className="mono">Langkah ke-{step} dari {total}</span>
      </div>
      <p className="coach-message" aria-live="polite" aria-busy={judging}>{message}</p>
      <div className="coach-actions">
        <Button variant="outline" onClick={onHint} disabled={!canAct}>Petunjuk</Button>
        <Button variant="outline" onClick={onReveal} disabled={!canAct}>Tampilkan langkah</Button>
        <Button variant="secondary" onClick={onRestart}>Mulai ulang</Button>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: `TrainingSummary`**

`src/features/opening-trainer/components/TrainingSummary.tsx`:

```tsx
import { Link } from '@tanstack/react-router'
import { OpeningBadge } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Opening } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { sanAt, summary, userStepPly, type TrainerState } from '../lib/trainer'

type Props = { state: TrainerState; opening: Opening | null; onRestart: () => void }

const notation = (ply0: number, san: string) => `${Math.floor(ply0 / 2) + 1}${ply0 % 2 === 0 ? '.' : '...'} ${san}`

export function TrainingSummary({ state, opening, onRestart }: Props) {
  const sum = summary(state)
  return (
    <div className="card coach-panel">
      <div className="coach-head">
        <OpeningBadge opening={opening} />
      </div>
      <p className="coach-message" aria-live="polite">
        {coachMessage({ kind: 'finished', bersih: sum.bersih, total: sum.total, opening: opening?.name ?? null })}
      </p>
      <table aria-label="Hasil latihan">
        <tbody>
          <tr><th scope="row">Bersih</th><td className="mono">{sum.bersih}</td></tr>
          <tr><th scope="row">Dengan petunjuk</th><td className="mono">{sum.petunjuk}</td></tr>
          <tr><th scope="row">Salah</th><td className="mono">{sum.salah}</td></tr>
        </tbody>
      </table>
      {sum.wrongSteps.length > 0 && (
        <>
          <p className="coach-message">Langkah yang salah:</p>
          <ul className="moments">
            {sum.wrongSteps.map((i) => {
              const ply = userStepPly(state, i)
              return (
                <li key={i}>
                  <span className="mono opening-badge">{notation(ply, sanAt(state.line, ply))}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <div className="coach-actions">
        <Button onClick={onRestart}>Latih lagi</Button>
        <Button variant="outline" asChild><Link to="/latihan">Pilih bukaan lain</Link></Button>
        <Button variant="outline" asChild><Link to="/openings">Buka explorer</Link></Button>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: `TrainingSession`**

`src/features/opening-trainer/components/TrainingSession.tsx`:

```tsx
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import type { Key } from 'chessground/types'
import type { Eco } from '@/features/openings'
import { Board } from '@/shared/components/board/Board'
import { createBrowserEngine } from '@/shared/engine/browser'
import type { Engine } from '@/shared/engine/engine'
import { whenVisible } from '@/shared/lib/visibility'
import type { Color } from '@/shared/types/chess'
import { coachMessage } from '../lib/coach'
import { evaluateDeviation, type Deviation } from '../lib/evaluate'
import { lineToUci, userSteps, type EcoLine } from '../lib/lines'
import {
  askHint, expectedMove, fenAt, isFinished, isUserTurn, judge, playCorrect, playOpponent, playWrong, reveal,
  sanOf, startTrainer,
} from '../lib/trainer'
import { CoachPanel } from './CoachPanel'
import { TrainingSummary } from './TrainingSummary'

const OPPONENT_DELAY_MS = 600
const epdOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

type Props = { line: EcoLine; color: Color; eco: Eco }

export function TrainingSession({ line, color, eco }: Props) {
  const uciLine = useMemo(() => lineToUci(line.pgn), [line])
  const total = userSteps(uciLine.length, color)
  const startMessage = coachMessage({ kind: 'start', name: line.name, steps: total })

  const [t, setT] = useState(() => startTrainer(uciLine, color))
  const [message, setMessage] = useState(startMessage)
  const [judging, setJudging] = useState(false)
  const [rev, setRev] = useState(0)
  const token = useRef(0)
  const engineRef = useRef<Engine | null>(null)

  const fen = useMemo(() => fenAt(t), [t])
  const finished = isFinished(t)
  const opponentTurn = !finished && !isUserTurn(t)
  const canAct = isUserTurn(t) && !judging

  // Langkah otomatis lawan.
  useEffect(() => {
    if (!opponentTurn) return
    const id = setTimeout(() => setT((s) => playOpponent(s)), OPPONENT_DELAY_MS)
    return () => clearTimeout(id)
  }, [opponentTurn, t.ply])

  // Engine dan evaluasi yang tertunda dibersihkan saat halaman ditinggalkan.
  useEffect(
    () => () => {
      token.current++
      engineRef.current?.dispose()
      engineRef.current = null
    },
    [],
  )

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (!canAct) return map // papan dikunci saat lawan melangkah atau coach menilai
    for (const m of new Chess(fen).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [fen, canAct])

  const opening = useMemo(() => eco.identify(t.line.slice(0, t.ply)).opening, [eco, t.line, t.ply])
  const expected = expectedMove(t)

  async function onBoardMove(raw: string) {
    if (!canAct) return
    const game = new Chess(fen)
    const to = raw.slice(2, 4)
    // ponytail: promosi selalu ke ratu (jalur ECO tidak memuat promosi bawah); dialog pilihan bila nanti dibutuhkan.
    const promo = game.get(raw.slice(0, 2) as Square)?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : ''
    const uci = raw + promo
    const san = game.move({ from: raw.slice(0, 2), to, promotion: promo || undefined }).san // legal: berasal dari `dests`
    const verdict = judge(t, uci, eco)

    if (verdict === 'benar') {
      setT(playCorrect(t))
      setMessage(coachMessage({ kind: 'correct', san }))
      return
    }
    setT(playWrong(t))
    setRev((r) => r + 1) // papan memulihkan posisi: langkah yang diseret ditolak
    if (verdict === 'teori-lain') {
      setMessage(coachMessage({ kind: 'alternate', san, opening: eco.openingAt(epdOf(game.fen()))?.name ?? null }))
      return
    }

    // Di luar teori: Stockfish menilai. Engine baru dibuat di sini (malas).
    const mine = ++token.current
    setJudging(true)
    setMessage(coachMessage({ kind: 'judging' }))
    let deviation: Deviation | null = null
    try {
      await whenVisible()
      engineRef.current ??= await createBrowserEngine()
      deviation = await evaluateDeviation(engineRef.current, fen, uci)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // "Mulai ulang" sudah membersihkan keadaan
      deviation = null // engine gagal dimuat: turun ke pesan tanpa penilaian
    }
    if (token.current !== mine) return
    setJudging(false)
    setMessage(coachMessage({ kind: 'offTheory', san, deviation }))
  }

  function onHint() {
    if (!canAct) return
    const next = askHint(t)
    setT(next)
    setMessage(coachMessage({ kind: 'hint', level: next.hintLevel as 1 | 2 }))
  }

  function onReveal() {
    if (!canAct || !expected) return
    setMessage(coachMessage({ kind: 'reveal', san: sanOf(fen, expected) }))
    setT(reveal(t))
  }

  function onRestart() {
    token.current++ // evaluasi yang tertunda menjadi usang
    engineRef.current?.stop()
    setJudging(false)
    setT(startTrainer(uciLine, color))
    setMessage(startMessage)
    setRev((r) => r + 1)
  }

  return (
    <main className="page">
      <h1>{line.name}</h1>
      <section className="review" aria-label="Sesi latihan">
        <div className="board-col">
          <Board
            fen={fen}
            orientation={color === 'w' ? 'white' : 'black'}
            lastMove={t.ply > 0 ? t.line[t.ply - 1] : undefined}
            check={new Chess(fen).inCheck()}
            interactive={{ dests, onMove: onBoardMove }}
            highlight={t.hintLevel === 1 && expected ? expected.slice(0, 2) : undefined}
            bestMove={t.hintLevel === 2 && expected ? expected : undefined}
            resetKey={rev}
          />
        </div>
        <div className="side-col">
          {finished ? (
            <TrainingSummary state={t} opening={opening} onRestart={onRestart} />
          ) : (
            <CoachPanel
              opening={opening}
              step={Math.min(t.results.length + 1, total)}
              total={total}
              message={message}
              judging={judging}
              canAct={canAct}
              onHint={onHint}
              onReveal={onReveal}
              onRestart={onRestart}
            />
          )}
        </div>
      </section>
    </main>
  )
}
```

- [ ] **Step 5: `LinePicker`**

`src/features/opening-trainer/components/LinePicker.tsx`:

```tsx
import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Color } from '@/shared/types/chess'
import { autoColor, groupFamilies, searchLines, userSteps, type EcoLine } from '../lib/lines'

type Choice = 'auto' | Color
const MAX_RESULTS = 50

function LineRow({ line, choice }: { line: EcoLine; choice: Choice }) {
  const chosen = choice === 'auto' ? autoColor(line.plies) : choice
  const content = (
    <>
      <span className="mono">{line.eco}</span>
      <strong>{line.name}</strong>
      <span className="mono">{line.plies} ply</span>
    </>
  )
  if (userSteps(line.plies, chosen) === 0) {
    return (
      <span className="line-row line-row-off" aria-disabled="true">
        {content}
        <small>Tidak ada langkah untuk warna ini</small>
      </span>
    )
  }
  return (
    <Link to="/latihan" search={{ line: line.id, color: choice === 'auto' ? undefined : choice }} className="line-row">
      {content}
    </Link>
  )
}

export function LinePicker({ lines }: { lines: EcoLine[] }) {
  const [query, setQuery] = useState('')
  const [choice, setChoice] = useState<Choice>('auto')
  const [open, setOpen] = useState<string | null>(null)
  const families = useMemo(() => groupFamilies(lines), [lines])
  const found = useMemo(() => searchLines(lines, query), [lines, query])
  const searching = query.trim() !== ''

  return (
    <main className="page">
      <h1>Latihan bukaan</h1>
      <div className="picker">
        <fieldset>
          <legend>Warna</legend>
          {(['auto', 'w', 'b'] as const).map((c) => (
            <label key={c}>
              <input type="radio" name="color" checked={choice === c} onChange={() => setChoice(c)} />
              {c === 'auto' ? 'Otomatis' : c === 'w' ? 'Putih' : 'Hitam'}
            </label>
          ))}
        </fieldset>
        <label htmlFor="search" className="picker-label">Cari bukaan atau kode ECO</label>
        <input
          id="search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="mis. Ruy Lopez atau C60"
          autoComplete="off"
        />

        {searching ? (
          found.length === 0 ? (
            <p>Tidak ada bukaan yang cocok.</p>
          ) : (
            <>
              <p className="mono">{found.length > MAX_RESULTS ? `Menampilkan ${MAX_RESULTS} dari ${found.length} hasil` : `${found.length} hasil`}</p>
              <ul className="line-list">
                {found.slice(0, MAX_RESULTS).map((l) => (
                  <li key={l.id}><LineRow line={l} choice={choice} /></li>
                ))}
              </ul>
            </>
          )
        ) : (
          <ul className="family-list">
            {families.map((f) => (
              <li key={f.name}>
                <button
                  type="button"
                  className="move-btn family-btn"
                  aria-expanded={open === f.name}
                  onClick={() => setOpen(open === f.name ? null : f.name)}
                >
                  <span>{f.name}</span>
                  <span className="mono">{f.lines.length}</span>
                </button>
                {open === f.name && (
                  <ul className="line-list">
                    {f.lines.map((l) => (
                      <li key={l.id}><LineRow line={l} choice={choice} /></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
```

- [ ] **Step 6: `OpeningTrainer`, `index.ts`, dan rute**

`src/features/opening-trainer/components/OpeningTrainer.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { loadEco, type Eco } from '@/features/openings'
import { Button } from '@/shared/components/ui/button'
import type { Color } from '@/shared/types/chess'
import { loadEcoLines, resolveColor, type EcoLine } from '../lib/lines'
import { LinePicker } from './LinePicker'
import { TrainingSession } from './TrainingSession'

type Props = { lineId?: number; color?: Color }

export function OpeningTrainer({ lineId, color }: Props) {
  const [data, setData] = useState<{ lines: EcoLine[]; eco: Eco } | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    setFailed(false)
    Promise.all([loadEcoLines(), loadEco()]).then(
      ([lines, eco]) => live && setData({ lines, eco }),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [attempt])

  if (failed) {
    return (
      <main className="page">
        <h1>Latihan bukaan</h1>
        <p role="alert" className="error">Data bukaan gagal dimuat.</p>
        <div><Button onClick={() => setAttempt((a) => a + 1)}>Coba lagi</Button></div>
      </main>
    )
  }
  if (!data) {
    return (
      <main className="page">
        <h1>Latihan bukaan</h1>
        <p>Memuat data bukaan…</p>
      </main>
    )
  }
  if (lineId === undefined) return <LinePicker lines={data.lines} />

  const line = data.lines[lineId]
  if (!line) {
    return (
      <main className="page">
        <h1>Latihan bukaan</h1>
        <p role="alert" className="error">Bukaan tidak ditemukan.</p>
        <div><Button asChild><Link to="/latihan">Pilih bukaan</Link></Button></div>
      </main>
    )
  }
  const chosen = resolveColor(line.plies, color)
  return <TrainingSession key={`${line.id}-${chosen}`} line={line} color={chosen} eco={data.eco} />
}
```

`src/features/opening-trainer/index.ts`:

```ts
export { OpeningTrainer } from './components/OpeningTrainer'
```

`src/routes/latihan.tsx`:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { OpeningTrainer } from '@/features/opening-trainer'

type Search = { line?: number; color?: 'w' | 'b' }

export const Route = createFileRoute('/latihan')({
  validateSearch: (s: Record<string, unknown>): Search => {
    const n = s.line === undefined ? NaN : Number(s.line)
    return {
      ...(Number.isInteger(n) && n >= 0 ? { line: n } : {}),
      ...(s.color === 'w' || s.color === 'b' ? { color: s.color } : {}),
    }
  },
  component: Latihan,
})

function Latihan() {
  const { line, color } = Route.useSearch()
  return <OpeningTrainer lineId={line} color={color} />
}
```

- [ ] **Step 7: Gaya**

Di `src/styles/theme.css`, ganti baris media-query grid beranda:

```css
@media (min-width: 700px) { .feature-grid { grid-template-columns: 1fr 1fr; } }
```

dengan:

```css
.feature-grid { grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }
```

dan tambahkan di akhir berkas:

```css

/* ---------- Latihan bukaan ---------- */
.picker { display: grid; gap: 1rem; }
.picker fieldset {
  display: flex; flex-wrap: wrap; gap: 0.25rem 1.25rem; margin: 0; padding: 0.5rem 1rem 0.75rem; background: #fff;
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-ui); box-shadow: 0 var(--lip) 0 0 var(--color-ink);
}
.picker legend { font-weight: 800; padding: 0 0.4rem; }
.picker fieldset label { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 44px; font-weight: 700; }
.picker fieldset input { min-height: 0; width: 1.25rem; height: 1.25rem; accent-color: var(--color-ink); }
.picker-label { font-weight: 800; font-size: 0.85rem; }
.picker input[type='search'] {
  width: 100%; padding: 0.5rem 0.75rem; background: var(--color-paper); font-family: var(--font-mono);
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-sm); box-shadow: 0 var(--lip-sm) 0 0 var(--color-ink);
}
.picker p { margin: 0; font-weight: 700; }
.family-list, .line-list { list-style: none; margin: 0; padding: 0 0 var(--lip-sm); display: grid; gap: 0.6rem; }
.line-list { margin-top: 0.6rem; padding-left: 0.75rem; gap: 0.5rem; }
.family-btn { width: 100%; font-weight: 800; }
.line-row {
  display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; min-height: 44px; padding: 0.4rem 0.75rem;
  color: inherit; text-decoration: none; background: var(--color-paper);
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-sm); box-shadow: 0 var(--lip-sm) 0 0 var(--color-ink);
  transition: translate var(--press-ms) ease-out, box-shadow var(--press-ms) ease-out, filter var(--press-ms) ease-out;
}
.line-row:hover { filter: brightness(1.05); background: var(--color-accent); }
.line-row:active { translate: 0 var(--lip-sm); box-shadow: 0 0 0 0 var(--color-ink); filter: none; }
.line-row-off { opacity: 0.5; box-shadow: none; background: var(--color-paper); }
.line-row-off:hover { background: var(--color-paper); filter: none; }
.line-row-off:active { translate: none; }
.coach-panel { display: grid; gap: 0.75rem; padding: 0.75rem; }
.coach-head { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: center; }
.coach-message { margin: 0; font-weight: 700; min-height: 3rem; overflow-wrap: anywhere; }
.coach-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.coach-panel table { width: 100%; border-collapse: collapse; }
.coach-panel th, .coach-panel td { border: 2px solid var(--color-ink); padding: 0.3rem 0.6rem; text-align: left; }
```

- [ ] **Step 8: Typecheck, tes, dan asap di browser**

Run: `npm run typecheck && npm test`
Expected: tanpa galat tipe, semua tes lulus. (Pohon rute `src/routeTree.gen.ts` dibuat ulang oleh server dev yang berjalan; bila tidak, jalankan `npm run build` lebih dulu lalu ulangi typecheck.)

Smoke: pastikan server dev berjalan di `http://localhost:3000` (jangan hentikan proses yang bukan milik Anda; bila belum ada, `npm run dev` di latar belakang). Buka `/latihan`: harus muncul judul "Latihan bukaan", kelompok warna, kolom cari, dan daftar keluarga dengan "Sicilian Defense" di urutan pertama. Pemeriksaan penuh ada di Tugas 7.

---

### Task 7: Tautan header, kartu beranda, dan verifikasi akhir

**Files:**
- Modify: `src/shared/components/SiteHeader.tsx`
- Modify: `src/features/home/components/Home.tsx`

**Interfaces:**
- Consumes: rute `/latihan` (Tugas 6).
- Produces: tautan "Latihan" di header dan kartu "Latih bukaan" di beranda.

- [ ] **Step 1: Header dan beranda**

Di `src/shared/components/SiteHeader.tsx`, tambahkan setelah tautan Bukaan:

```tsx
        <Link to="/latihan" className="site-link">Latihan</Link>
```

Di `src/features/home/components/Home.tsx`, tambahkan kartu ketiga setelah kartu "Jelajah bukaan" di dalam `.feature-grid`:

```tsx
        <Link to="/latihan" className="feature-card">
          <h2>Latih bukaan</h2>
          <p>Mainkan jalur bukaan langkah demi langkah dengan coach: petunjuk, koreksi, dan penilaian Stockfish.</p>
        </Link>
```

- [ ] **Step 2: Tes, typecheck, build**

Run: `npm test && npm run typecheck && npm run build`
Expected: semua tes lulus, tanpa galat tipe, build sukses (prerender `/` tanpa galat).

- [ ] **Step 3: Verifikasi di browser**

Pakai server dev di `http://localhost:3000` (jangan hentikan proses yang bukan Anda mulai). Untuk tiap butir, catat hasilnya; bila ada yang gagal, perbaiki akar masalahnya sebelum lanjut.

Pemilih:
1. `/` menampilkan tiga kartu fitur; header memuat Review, Bukaan, Latihan; tautan aktif bergaya benar di `/latihan`.
2. `/latihan`: daftar keluarga (Sicilian Defense pertama, jumlah di sampingnya). Klik "Ruy Lopez" membuka daftarnya dan baris "Ruy Lopez" (5 ply) paling atas; klik lagi menutup. Hanya satu keluarga terbuka.
3. Cari "kadas": hanya baris Kádas. Cari "c60": hanya kode C60. Cari "zzzz": "Tidak ada bukaan yang cocok.". Hapus teks: kembali ke keluarga.
4. Pilih warna Hitam lalu cari "Amar Opening" (1 ply): baris itu redup dengan keterangan "Tidak ada langkah untuk warna ini" dan tidak bisa diklik. Dengan Otomatis atau Putih bisa diklik.

Sesi (pilih "Ruy Lopez", 5 ply, sebagai Putih):
5. Papan menghadap putih; panel coach: nama bukaan tidak tampil di awal (belum ada langkah), "Langkah ke-1 dari 3", pesan "Latihan Ruy Lopez: 3 langkah untukmu.".
6. Seret `e2` ke `e4`: pesan "Benar: e4.", lalu setelah sekitar 0,6 detik hitam memainkan `e5` otomatis; badge bukaan muncul; "Langkah ke-2 dari 3".
7. Salah langkah teori lain: mainkan `Nc3`. Bidak kembali ke petak asal; pesan "Nc3 juga langkah teori (...), tetapi bukan jalur ini. Coba lagi.". Langkah tetap ke-2.
8. Salah di luar teori (mis. `h4`): pesan "Coach sedang menilai…" lalu "h4 keluar dari teori. Stockfish menilainya <Label> (peluang menang turun ±N%). Langkah yang lebih baik: <SAN>. Coba lagi." Papan terkunci selama menilai (bidak tidak bisa digeser), bidak kembali. Tab Network menunjukkan `/engine/...` baru diminta pada saat ini, bukan sebelumnya.
9. Petunjuk: tekan sekali menyorot petak asal `Nf3` (`g1`) dengan lingkaran kuning; tekan kedua menggambar panah `g1`-`f3`. Mainkan `Nf3`: pesan benar dan sorotan hilang.
10. Selesaikan dengan `Bb5` lalu lihat layar akhir: judul bukaan "Ruy Lopez", pesan "Jalur selesai: Ruy Lopez. N dari 3 langkah benar tanpa bantuan.", tabel Bersih/Dengan petunjuk/Salah sesuai yang Anda lakukan (langkah ke-2 dengan salah dan petunjuk harus terhitung Salah), daftar "Langkah yang salah" menampilkan `2. Nf3`.
11. "Latih lagi" memulai ulang dari awal tanpa memuat ulang halaman. "Pilih bukaan lain" kembali ke daftar. "Buka explorer" membuka `/openings`.
12. "Tampilkan langkah": memainkan langkah yang benar, pesan "Langkah jalur ini: ...", hasil langkah itu Salah di layar akhir.
13. "Mulai ulang" saat coach sedang menilai: pesan kembali ke awal, papan bisa dimainkan, tidak ada pesan penilaian yang muncul belakangan.

Sebagai Hitam (pilih "Ruy Lopez", warna Hitam):
14. Papan menghadap hitam; putih memainkan `e4` otomatis; "Langkah ke-1 dari 2".

Galat dan tepi:
15. `/latihan?line=999999`: "Bukaan tidak ditemukan." dengan tombol kembali. `/latihan?line=abc` dan `/latihan?line=-1` menampilkan pemilih (parameter diabaikan). `/latihan?line=<id Ruy Lopez>&color=x` memakai warna Otomatis.
16. Blokir `/engine/` (DevTools, Network, block request URL) lalu langkah di luar teori: pesan "<SAN> bukan langkah teori. Coba lagi." tanpa label, latihan tetap bisa dilanjutkan.
17. Pindah ke halaman lain di tengah penilaian: konsol bebas galat "state update on unmounted" yang baru dan worker engine berhenti (tab Sources/Threads tidak menyisakan worker).

Catat juga ukuran dan waktu: `eco-lines.json` (mentah dan gzip dari Tugas 1) dan lama menunggu penilaian Stockfish pertama (sebelum dan sesudah engine termuat).

- [ ] **Step 4: Perbarui spec dengan hasil ukur dan keputusan**

Di `docs/superpowers/specs/2026-12-14-opening-trainer-design.md`:
1. Bagian 3: ganti "Perkiraan ukuran sekitar 250 KB mentah (193 ribu karakter PGN); diukur saat implementasi." dengan ukuran nyata dari Tugas 1 (mentah dan gzip).
2. Bagian 2 butir 3: ganti "**Buka di explorer**" dengan "**Buka explorer**" dan tambahkan kalimat: "Tautan hanya membuka `/openings` (explorer belum punya state di URL)."
3. Bagian 9 butir 2: tambahkan hasil ukur waktu penilaian pertama dan berikutnya dari Tugas 7 langkah 3 (desktop).
4. Bagian 2 butir 2: tambahkan "Pencarian menampilkan maksimal 50 hasil. Hanya satu keluarga yang terbuka sekaligus."
5. Bagian 2 butir 4: ganti kalimat pertama dengan "`line` di luar jangkauan: pesan singkat dan tautan kembali ke pemilih. `line` yang bukan bilangan bulat tak negatif diabaikan dan pemilih tampil."
