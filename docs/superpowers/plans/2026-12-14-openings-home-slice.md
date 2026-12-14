# Slice Bukaan (ECO + Explorer) dan Halaman Utama Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambah data bukaan ECO lokal, nama bukaan dan label Book di review game, explorer bukaan di `/openings`, halaman utama `/` dengan daftar game terakhir, dan header navigasi. Semuanya tanpa backend.

**Architecture:** `public/eco.json` dibangun dari TSV `lichess-org/chess-openings` oleh logika murni `buildEco.ts` (dipanggil skrip Node). Modul `eco.ts` membungkus data itu menjadi fungsi murni (`identify`, `isBookPosition`, `openingAt`, `nextMoves`) dan dimuat sekali per sesi lewat `loadEco()`. Review game memakainya lewat opsi `isBook` (sudah ada) dan opsi baru `identify`. Hasil review disimpan di localStorage oleh `history.ts` (fungsi murni di atas objek bergaya `Storage`). Rute: `/` (beranda), `/review`, `/openings`.

**Tech Stack:** TanStack Start (mode SPA) + TanStack Router (rute berbasis berkas), React 19, `chess.js`, Chessground, Vitest, Tailwind v4 dengan tema brutalism di `src/styles/theme.css`.

## Global Constraints

Nilai di bawah disalin dari spec `docs/superpowers/specs/2026-12-14-openings-home-design.md`. Berlaku untuk semua tugas.

- Tanpa backend: tanpa Supabase, login, server function, atau `zod`.
- Rute: `/` beranda, `/review` (search param opsional `game=<id>`), `/openings`.
- `<title>` aplikasi: `le-chess`. Teks UI berbahasa Indonesia.
- Kunci EPD = 4 bidang pertama FEN (bidak, giliran, rokade, en passant). `chess.js` hanya menulis kotak en passant bila legal, sama dengan data sumber.
- Kunci localStorage: `le-chess:reviews:v1`. Maksimal **10** game, terbaru di depan. PGN dan depth yang sama menggantikan entri lama.
- Kegagalan `loadEco` tidak boleh memblokir review (review jalan tanpa label Book dan tanpa badge) maupun papan explorer.
- Target sentuh minimal 44px. Setiap tampilan punya keadaan memuat, kosong, dan galat sendiri.
- Gaya mengikuti token di `src/styles/theme.css` (border 3px tinta, lip tanpa blur, `--radius-ui`, `--radius-sm`, `--radius-xs`). Tanpa gradien, tanpa bayangan lembut.
- Lisensi data ECO (CC0) dan sumbernya dicatat di `data/eco/README.md` sebelum dikomit.
- Pesan commit diakhiri baris `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (pakai `-m` kedua, seperti di langkah commit).
- Tanpa tes komponen React (mengikuti pola kode yang ada). UI diperiksa lewat `npm run typecheck` dan browser.

## Keputusan di plan ini (menyimpang atau melengkapi spec)

1. **`findPositionByName` tidak dibuat.** Satu-satunya pemakainya adalah tab "Bukaan saya" yang ditunda. Spec dikoreksi di Tugas 8.
2. **Kuota localStorage penuh:** entri tertua dibuang **berulang** sampai muat (spec: sekali). Satu game besar bisa butuh membuang lebih dari satu entri. Bila game itu sendirian pun tidak muat, tidak ada yang berubah di penyimpanan. Spec dikoreksi di Tugas 8.
3. **Promosi di explorer selalu menjadi ratu.** Data ECO tidak memuat promosi bawah, dan tanpa ini papan butuh dialog pilihan bidak. Ditandai komentar `ponytail:`.
4. **Urutan daftar langkah di explorer:** menurut SAN (alfabet), karena tanpa statistik tidak ada ukuran "populer".
5. **`id` game tersimpan** dibuat dari waktu dan angka acak (bukan `crypto.randomUUID`), karena `randomUUID` tidak tersedia di HTTP non-localhost (pengujian di HP lewat IP laptop).
6. **Data ECO dipin ke satu commit** sumber (`48a8c0e733facfdc9a3723fe882e51ec28014074`, 2026-11-20) supaya nama di tes tidak bergeser.
7. **Node untuk skrip build:** `scripts/build-eco.mjs` mengimpor `buildEco.ts` langsung (Node 22.18+ atau 23.6+ membuang tipe tanpa flag; lingkungan ini memakai Node 24).

## Struktur berkas

```
data/eco/a.tsv … e.tsv, data/eco/README.md     (baru) sumber + atribusi
scripts/build-eco.mjs                          (baru) tulis public/eco.json
public/eco.json                                (baru, dikomit) hasil build, ±1,2 MB mentah / ±141 KB gzip
package.json                                   (ubah) skrip build-eco
src/shared/types/chess.ts                      (ubah) tipe Opening
src/shared/components/SiteHeader.tsx           (baru) header navigasi
src/shared/components/board/Board.tsx          (ubah) mode interaktif opsional
src/styles/theme.css                           (ubah) gaya header, beranda, explorer, badge
src/features/openings/
  index.ts                                     (baru) loadEco, OpeningBadge, OpeningExplorer
  lib/buildEco.ts, buildEco.test.ts            (baru) parseTsv + buildEco (murni)
  lib/eco.ts, eco.test.ts                      (baru) createEco + loadEco
  components/OpeningBadge.tsx                  (baru)
  components/OpeningExplorer.tsx               (baru)
src/features/game-review/
  index.ts                                     (ubah) ekspor history untuk beranda
  lib/review.ts, review.test.ts                (ubah) opsi identify, hasil opening
  lib/history.ts, history.test.ts              (baru) simpan 10 review terakhir
  hooks/useGameReview.ts                       (ubah) muat ECO, simpan hasil, show()
  components/Summary.tsx                       (ubah) bagian Bukaan
  components/ReviewWorkbench.tsx               (ubah) gameId, h1, navigate
src/features/home/
  index.ts, components/Home.tsx, components/RecentGames.tsx   (baru)
src/routes/__root.tsx                          (ubah) header, title, lang
src/routes/index.tsx                           (ubah) beranda
src/routes/review.tsx, openings.tsx            (baru)
src/routeTree.gen.ts                           (dibuat ulang oleh build)
docs/superpowers/specs/2026-12-14-openings-home-design.md   (ubah, Tugas 8)
```

---

### Task 1: Data ECO dan skrip build

**Files:**
- Create: `data/eco/a.tsv`, `b.tsv`, `c.tsv`, `d.tsv`, `e.tsv`, `data/eco/README.md`
- Create: `src/features/openings/lib/buildEco.ts`
- Create: `scripts/build-eco.mjs`
- Create: `public/eco.json` (dihasilkan)
- Modify: `package.json` (skrip `build-eco`)
- Test: `src/features/openings/lib/buildEco.test.ts`

**Interfaces:**
- Consumes: `Opening` dari `src/shared/types/chess.ts` (ditambahkan di sini, lihat Step 1).
- Produces (dipakai Tugas 2):
  - `type EcoRow = { eco: string; name: string; pgn: string }`
  - `type EcoData = { version: 1; positions: Record<string, Opening | null>; next: Record<string, string[]> }`
  - `parseTsv(text: string): EcoRow[]`
  - `buildEco(rows: EcoRow[]): EcoData`
  - Berkas `public/eco.json` = `JSON.stringify(buildEco(semua baris a–e)) + '\n'`.

- [ ] **Step 1: Tambah tipe `Opening`**

Di `src/shared/types/chess.ts`, tambahkan di bawah `export type Color = 'w' | 'b'`:

```ts
export type Opening = { eco: string; name: string }
```

- [ ] **Step 2: Unduh data sumber (dipin ke satu commit) dan catat atribusi**

```bash
mkdir -p data/eco
SHA=48a8c0e733facfdc9a3723fe882e51ec28014074
for v in a b c d e; do curl -sfL -o data/eco/$v.tsv "https://raw.githubusercontent.com/lichess-org/chess-openings/$SHA/$v.tsv"; done
md5 data/eco/*.tsv    # Linux: md5sum data/eco/*.tsv
wc -l data/eco/*.tsv
```

Expected md5 (a, b, c, d, e): `38547252482c26caa72afcf4862b50a1`, `d5df8754d529ef5b6196860cf2d12989`, `f8a86b5866a09b2c0e1b64f6d20d59da`, `de41083d89bc923f8428915e561a4c83`, `5b4957ac63e6b2944f132a7b5d2c6121`. `wc -l`: 824, 782, 1251, 645, 368 (total 3870 baris termasuk 5 header, jadi 3865 baris data). Bila md5 berbeda, **berhenti** dan periksa: nama di tes plan ini mengandaikan data persis ini.

Tulis `data/eco/README.md`:

```markdown
# Data bukaan (ECO)

Sumber: https://github.com/lichess-org/chess-openings, commit `48a8c0e733facfdc9a3723fe882e51ec28014074` (2026-11-20).
Berkas: `a.tsv` sampai `e.tsv` (kolom `eco`, `name`, `pgn`).

Lisensi: kumpulan fakta di domain publik, dan kurasinya dilepas dengan CC0 1.0 (Public Domain Dedication),
menurut README repositori sumber. Atribusi tidak diwajibkan, dicatat di sini sebagai sumber.

`public/eco.json` dibangun dari berkas ini dengan `npm run build-eco`. Jangan sunting `eco.json` dengan tangan.
```

- [ ] **Step 3: Tulis tes yang gagal**

`src/features/openings/lib/buildEco.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { buildEco, parseTsv } from './buildEco'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -'
const AFTER_E4_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -'

describe('parseTsv', () => {
  it('melewati header dan baris kosong, memisah kolom dengan tab', () => {
    const text = 'eco\tname\tpgn\nB00\tKing\'s Pawn Game\t1. e4\n\nA00\tAmar Opening\t1. Nh3\n'
    expect(parseTsv(text)).toEqual([
      { eco: 'B00', name: "King's Pawn Game", pgn: '1. e4' },
      { eco: 'A00', name: 'Amar Opening', pgn: '1. Nh3' },
    ])
  })
  it('baris dengan kolom kurang atau lebih -> galat', () => {
    expect(() => parseTsv('eco\tname\tpgn\nB00\tHanya dua')).toThrowError(/tidak valid/)
    expect(() => parseTsv('eco\tname\tpgn\nB00\ta\t1. e4\tlebih')).toThrowError(/tidak valid/)
  })
})

describe('buildEco', () => {
  const rows = [
    { eco: 'B00', name: "King's Pawn Game", pgn: '1. e4' },
    { eco: 'C20', name: "King's Pawn Game: Open", pgn: '1. e4 e5' },
    { eco: 'C50', name: 'Italian Game', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4' },
  ]

  it('positions: semua posisi di jalur, hanya posisi akhir baris yang bernama', () => {
    const { positions } = buildEco(rows)
    expect(Object.keys(positions)).toHaveLength(6) // awal, e4, e5, Nf3, Nc6, Bc4
    expect(positions[START]).toBeNull()
    expect(positions[AFTER_E4]).toEqual({ eco: 'B00', name: "King's Pawn Game" })
    expect(positions[AFTER_E4_E5]).toEqual({ eco: 'C20', name: "King's Pawn Game: Open" })
    expect(Object.values(positions).filter(Boolean)).toHaveLength(3) // Nf3 dan Nc6 tanpa nama
  })

  it('next: langkah lanjutan UCI per posisi, terurut', () => {
    const { next } = buildEco([...rows, { eco: 'A40', name: "Queen's Pawn Game", pgn: '1. d4' }])
    expect(next[START]).toEqual(['d2d4', 'e2e4'])
    expect(next[AFTER_E4]).toEqual(['e7e5'])
    expect(next[AFTER_E4_E5]).toEqual(['g1f3'])
  })

  it('transposisi: dua baris ke posisi sama menjadi satu entri, nama pertama menang', () => {
    const { positions, next } = buildEco([
      { eco: 'A00', name: 'Pertama', pgn: '1. d4 Nf6 2. c4' },
      { eco: 'A00', name: 'Kedua', pgn: '1. c4 Nf6 2. d4' },
    ])
    const named = Object.values(positions).filter(Boolean)
    expect(named).toEqual([{ eco: 'A00', name: 'Pertama' }])
    expect(next[START]).toEqual(['c2c4', 'd2d4'])
  })

  it('langkah ilegal -> galat yang menyebut barisnya', () => {
    expect(() => buildEco([{ eco: 'Z99', name: 'Rusak', pgn: '1. e5' }])).toThrowError(/Z99 Rusak/)
  })

  it('kunci terurut agar hasil deterministik', () => {
    const { positions, next } = buildEco(rows)
    const keys = Object.keys(positions)
    expect(keys).toEqual([...keys].sort())
    expect(Object.keys(next)).toEqual([...Object.keys(next)].sort())
  })
})

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const real = [...'abcde'].flatMap((v) => parseTsv(read(`../../../../data/eco/${v}.tsv`)))

describe('data ECO nyata', () => {
  it('jumlah baris wajar', () => {
    expect(real.length).toBe(3865)
  })

  it('public/eco.json sesuai data/eco (bila gagal: jalankan `npm run build-eco`)', () => {
    expect(JSON.stringify(buildEco(real)) + '\n').toBe(read('../../../../public/eco.json'))
  })

  it('skema: versi 1, semua EPD berisi 4 bidang, jumlah posisi wajar', () => {
    const eco = buildEco(real)
    expect(eco.version).toBe(1)
    const keys = [...Object.keys(eco.positions), ...Object.keys(eco.next)]
    expect(keys.every((k) => k.split(' ').length === 4)).toBe(true)
    expect(Object.keys(eco.positions).length).toBeGreaterThan(5000)
    expect(Object.keys(eco.positions).length).toBeLessThan(20000)
    expect(eco.next[START]).toHaveLength(20) // semua 20 langkah pertama ada di data
  })

  it('deterministik antar-eksekusi', () => {
    expect(JSON.stringify(buildEco(real))).toBe(JSON.stringify(buildEco(real)))
  })
})
```

- [ ] **Step 4: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/openings/lib/buildEco.test.ts`
Expected: FAIL, tidak bisa menemukan `./buildEco`.

- [ ] **Step 5: Implementasi `buildEco.ts`**

`src/features/openings/lib/buildEco.ts`:

```ts
import { Chess } from 'chess.js'
// Impor relatif (bukan alias `@/`) dan `import type` agar berkas ini bisa dijalankan Node langsung oleh skrip build.
import type { Opening } from '../../../shared/types/chess'

export type EcoRow = { eco: string; name: string; pgn: string }

export type EcoData = {
  version: 1
  /** Kunci = EPD. Ada sebagai kunci = masih teori. Nilai non-null = posisi akhir sebuah baris ECO (bernama). */
  positions: Record<string, Opening | null>
  /** EPD -> langkah lanjutan (UCI) yang ada di data, terurut. */
  next: Record<string, string[]>
}

const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const byKey = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : a > b ? 1 : 0)

/** Baris pertama (header) dan baris kosong dilewati. Kolom `eco`, `name`, `pgn` dipisah tab. */
export function parseTsv(text: string): EcoRow[] {
  return text
    .split('\n')
    .slice(1)
    .filter((line) => line.trim())
    .map((line) => {
      const [eco, name, pgn, ...extra] = line.split('\t')
      if (!eco || !name || !pgn || extra.length) throw new Error(`Baris TSV tidak valid: ${line}`)
      return { eco, name, pgn }
    })
}

/**
 * Memutar tiap baris dari posisi awal. Posisi awal ikut sebagai kunci (tanpa nama) agar `next` dan
 * `isBookPosition` konsisten. Bila beberapa baris berakhir di posisi yang sama (transposisi),
 * nama baris pertama yang dijumpai dipakai.
 */
export function buildEco(rows: EcoRow[]): EcoData {
  const start = epd(new Chess().fen())
  const positions: Record<string, Opening | null> = { [start]: null }
  const next: Record<string, Set<string>> = {}

  for (const row of rows) {
    const chess = new Chess()
    let prev = start
    try {
      for (const token of row.pgn.split(/\s+/)) {
        if (!token || /^\d+\.(\.\.)?$/.test(token)) continue // lewati nomor langkah ("1." atau "1...")
        const m = chess.move(token)
        const here = epd(chess.fen())
        ;(next[prev] ??= new Set()).add(m.from + m.to + (m.promotion ?? ''))
        if (!(here in positions)) positions[here] = null
        prev = here
      }
    } catch (e) {
      throw new Error(`${row.eco} ${row.name}: ${(e as Error).message}`)
    }
    if (positions[prev] === null) positions[prev] = { eco: row.eco, name: row.name }
  }

  return {
    version: 1,
    positions: Object.fromEntries(Object.entries(positions).sort(byKey)),
    next: Object.fromEntries(
      Object.entries(next)
        .sort(byKey)
        .map(([k, v]) => [k, [...v].sort()]),
    ),
  }
}
```

- [ ] **Step 6: Skrip build dan skrip npm**

`scripts/build-eco.mjs`:

```js
// Membangun public/eco.json dari data/eco/*.tsv. Hasilnya dikomit, jadi build aplikasi tidak butuh skrip ini.
// Mengimpor berkas .ts langsung: butuh Node 22.18+ / 23.6+ (type stripping bawaan).
import { readFileSync, writeFileSync } from 'node:fs'
import { buildEco, parseTsv } from '../src/features/openings/lib/buildEco.ts'

const rows = [...'abcde'].flatMap((v) => parseTsv(readFileSync(`data/eco/${v}.tsv`, 'utf8')))
const eco = buildEco(rows)
writeFileSync('public/eco.json', JSON.stringify(eco) + '\n')
console.log(`build-eco: ${rows.length} baris -> ${Object.keys(eco.positions).length} posisi, public/eco.json`)
```

Di `package.json`, tambahkan satu baris di `scripts` setelah `copy-engine`:

```json
    "build-eco": "node scripts/build-eco.mjs",
```

(jangan lupa koma pada baris `copy-engine` sebelumnya; susunannya: `"copy-engine": "...",` lalu `"build-eco": "...",` lalu `"postinstall": "..."`).

- [ ] **Step 7: Bangun `eco.json`**

Run: `npm run build-eco`
Expected: `build-eco: 3865 baris -> 7983 posisi, public/eco.json`. Cek ukuran: `ls -l public/eco.json` (±1,2 MB) dan `gzip -c public/eco.json | wc -c` (±141 KB).

- [ ] **Step 8: Jalankan tes, pastikan lulus**

Run: `npx vitest run src/features/openings/lib/buildEco.test.ts`
Expected: PASS (semua tes, termasuk "sesuai data/eco").

- [ ] **Step 9: Typecheck dan commit**

Run: `npm run typecheck` (Expected: tanpa galat).

```bash
git add data/eco public/eco.json scripts/build-eco.mjs package.json src/shared/types/chess.ts src/features/openings/lib/buildEco.ts src/features/openings/lib/buildEco.test.ts
git commit -m "feat(openings): data ECO lokal dan skrip build eco.json" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Modul `eco` (fungsi murni) dan `loadEco`

**Files:**
- Create: `src/features/openings/lib/eco.ts`
- Create: `src/features/openings/index.ts`
- Test: `src/features/openings/lib/eco.test.ts`

**Interfaces:**
- Consumes: `EcoData` dari `./buildEco`, `Opening` dari `@/shared/types/chess`, `public/eco.json`.
- Produces (dipakai Tugas 3, 4, 6):
  - `type Identified = { opening: Opening | null; leftTheoryPly: number | null }`
  - `type Eco = { identify(uciMoves: string[]): Identified; isBookPosition(epd: string): boolean; openingAt(epd: string): Opening | null; nextMoves(epd: string): string[] }`
  - `createEco(data: EcoData): Eco`
  - `loadEco(): Promise<Eco>` (fetch `/eco.json` sekali per sesi; kegagalan tidak disimpan)
  - `src/features/openings/index.ts` mengekspor `loadEco`, tipe `Eco` dan `Identified`.
- Semantik `identify`: berjalan per ply dan mengambil nama non-null **terakhir** selama posisi masih ada di data. `leftTheoryPly` = ply pertama (1-based) yang posisinya tidak ada di data, `null` bila seluruh game masih teori. Setelah keluar teori nama tidak berubah lagi.

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/openings/lib/eco.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Chess } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EcoData } from './buildEco'
import { createEco } from './eco'

const data = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../../public/eco.json', import.meta.url)), 'utf8'),
) as EcoData
const eco = createEco(data)

/** "e4 e5 Nf3" -> ['e2e4', 'e7e5', 'g1f3'] */
const uci = (line: string) => {
  const c = new Chess()
  return line.split(' ').map((s) => {
    const m = c.move(s)
    return m.from + m.to + (m.promotion ?? '')
  })
}
const epdAfter = (line: string) => {
  const c = new Chess()
  for (const s of line.split(' ')) c.move(s)
  return c.fen().split(' ').slice(0, 4).join(' ')
}
const START = new Chess().fen().split(' ').slice(0, 4).join(' ')

describe('identify', () => {
  it('mengenali bukaan terkenal; seluruh game masih teori -> leftTheoryPly null', () => {
    expect(eco.identify(uci('e4 e5 Nf3 Nc6 Bb5'))).toEqual({
      opening: { eco: 'C60', name: 'Ruy Lopez' },
      leftTheoryPly: null,
    })
    expect(eco.identify(uci('e4 c5')).opening).toEqual({ eco: 'B20', name: 'Sicilian Defense' })
  })

  it('mengambil nama terdalam sepanjang jalur', () => {
    const line = 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7'
    expect(eco.identify(uci(line))).toEqual({
      opening: { eco: 'C95', name: 'Ruy Lopez: Closed, Breyer Defense, Zaitsev Hybrid' },
      leftTheoryPly: null,
    })
  })

  it('transposisi: urutan langkah berbeda, posisi sama, bukaan sama', () => {
    const a = eco.identify(uci('d4 Nf6 c4 e6 Nc3 Bb4'))
    const b = eco.identify(uci('c4 e6 Nc3 Nf6 d4 Bb4'))
    expect(a.opening).toEqual({ eco: 'E20', name: 'Nimzo-Indian Defense' })
    expect(b).toEqual(a)
  })

  it('keluar teori di ply tertentu (game Opera: Bxf3 di ply 8)', () => {
    const line = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6'
    expect(eco.identify(uci(line))).toEqual({
      opening: { eco: 'C41', name: 'Philidor Defense' },
      leftTheoryPly: 8,
    })
  })

  it('nama tidak berubah setelah keluar teori', () => {
    const line = 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Qe2 b5 Bb3 d6 c3 O-O a4 Bb7 d3 Na5'
    const r = eco.identify(uci(line))
    expect(r.leftTheoryPly).toBe(15)
    expect(r.opening).toEqual({ eco: 'C86', name: 'Ruy Lopez: Closed, Worrall Attack, Delayed Castling Line' })
  })

  it('keluar teori tepat setelah ply 1 yang bernama', () => {
    expect(eco.identify(uci('Nh3 h5'))).toEqual({
      opening: { eco: 'A00', name: 'Amar Opening' },
      leftTheoryPly: 2,
    })
  })

  it('tanpa langkah -> tanpa bukaan, tanpa titik keluar', () => {
    expect(eco.identify([])).toEqual({ opening: null, leftTheoryPly: null })
  })
})

describe('isBookPosition, openingAt, nextMoves', () => {
  it('posisi awal adalah teori dan punya 20 langkah lanjutan', () => {
    expect(eco.isBookPosition(START)).toBe(true)
    expect(eco.openingAt(START)).toBeNull()
    expect(eco.nextMoves(START)).toHaveLength(20)
  })

  it('posisi bernama: openingAt memberi nama, nextMoves memberi lanjutan', () => {
    const afterE4 = epdAfter('e4')
    expect(eco.openingAt(afterE4)).toEqual({ eco: 'B00', name: "King's Pawn Game" })
    expect(eco.nextMoves(afterE4)).toContain('e7e5')
    expect(eco.nextMoves(afterE4)).toHaveLength(19)
  })

  it('posisi di ujung baris ECO: masih teori tetapi tanpa lanjutan', () => {
    const afterC3 = epdAfter('c3') // Saragossa Opening, tidak ada lanjutan di data
    expect(eco.isBookPosition(afterC3)).toBe(true)
    expect(eco.nextMoves(afterC3)).toEqual([])
  })

  it('posisi di luar data: bukan teori, tanpa nama, tanpa lanjutan', () => {
    const outside = epdAfter('Nh3 h5')
    expect(eco.isBookPosition(outside)).toBe(false)
    expect(eco.openingAt(outside)).toBeNull()
    expect(eco.nextMoves(outside)).toEqual([])
  })
})

describe('loadEco', () => {
  const small: EcoData = { version: 1, positions: { x: null }, next: {} }
  const ok = () => ({ ok: true, status: 200, json: async () => small })

  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('memuat sekali per sesi: pemanggilan kedua memakai promise yang sama', async () => {
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEco } = await import('./eco')
    const a = loadEco()
    const b = loadEco()
    expect(a).toBe(b)
    await a
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/eco.json')
  })

  it('kegagalan tidak disimpan: pemanggilan berikutnya mencoba lagi', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', fetchMock)
    const { loadEco } = await import('./eco')
    await expect(loadEco()).rejects.toThrowError('offline')
    const eco2 = await loadEco()
    expect(eco2.isBookPosition('x')).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('respons non-OK dianggap gagal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })))
    const { loadEco } = await import('./eco')
    await expect(loadEco()).rejects.toThrowError(/404/)
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/openings/lib/eco.test.ts`
Expected: FAIL, tidak bisa menemukan `./eco`.

- [ ] **Step 3: Implementasi**

`src/features/openings/lib/eco.ts`:

```ts
import { Chess } from 'chess.js'
import type { Opening } from '@/shared/types/chess'
import type { EcoData } from './buildEco'

export type Identified = { opening: Opening | null; leftTheoryPly: number | null }

export type Eco = {
  /** Bukaan terdalam di jalur dan ply pertama (1-based) yang posisinya di luar data; null bila semua masih teori. */
  identify(uciMoves: string[]): Identified
  isBookPosition(epd: string): boolean
  openingAt(epd: string): Opening | null
  /** Langkah lanjutan (UCI) menurut data ECO; kosong bila tidak ada. */
  nextMoves(epd: string): string[]
}

export function createEco(data: EcoData): Eco {
  const known = (epd: string) => Object.hasOwn(data.positions, epd)
  return {
    isBookPosition: known,
    openingAt: (epd) => (known(epd) ? data.positions[epd] : null),
    nextMoves: (epd) => (Object.hasOwn(data.next, epd) ? data.next[epd] : []),
    identify(uciMoves) {
      const chess = new Chess()
      let opening: Opening | null = null
      for (const [i, uci] of uciMoves.entries()) {
        chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
        const epd = chess.fen().split(' ').slice(0, 4).join(' ')
        if (!known(epd)) return { opening, leftTheoryPly: i + 1 }
        opening = data.positions[epd] ?? opening
      }
      return { opening, leftTheoryPly: null }
    },
  }
}

let cached: Promise<Eco> | null = null

/** Memuat `/eco.json` sekali per sesi. Kegagalan tidak disimpan, jadi pemanggilan berikutnya mencoba lagi. */
export function loadEco(): Promise<Eco> {
  if (!cached) {
    const p = fetch('/eco.json')
      .then((r) => {
        if (!r.ok) throw new Error(`eco.json: HTTP ${r.status}`)
        return r.json() as Promise<EcoData>
      })
      .then(createEco)
    p.catch(() => {
      if (cached === p) cached = null
    })
    cached = p
  }
  return cached
}
```

`src/features/openings/index.ts`:

```ts
export { loadEco } from './lib/eco'
export type { Eco, Identified } from './lib/eco'
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/openings`
Expected: PASS (buildEco dan eco).

- [ ] **Step 5: Typecheck dan commit**

Run: `npm run typecheck` (Expected: tanpa galat).

```bash
git add src/features/openings/lib/eco.ts src/features/openings/lib/eco.test.ts src/features/openings/index.ts
git commit -m "feat(openings): modul eco (identify, isBookPosition, nextMoves) dan loadEco" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Review game memakai data bukaan (lib)

**Files:**
- Modify: `src/features/game-review/lib/review.ts` (impor, `ReviewOptions`, `ReviewResult`, return `reviewGame`)
- Test: `src/features/game-review/lib/review.test.ts` (tambah satu `describe`)

**Interfaces:**
- Consumes: `Opening` dari `@/shared/types/chess` (Tugas 1). Bentuk `identify` cocok dengan `Eco['identify']` (Tugas 2).
- Produces (dipakai Tugas 4, 5, 7):
  - `ReviewOptions.identify?: (uciMoves: string[]) => { opening: Opening | null; leftTheoryPly: number | null }`
  - `ReviewResult` bertambah `opening: Opening | null` dan `leftTheoryPly: number | null` (keduanya `null` bila `identify` tidak diberikan).

- [ ] **Step 1: Tulis tes yang gagal**

Di `src/features/game-review/lib/review.test.ts`, tambahkan di akhir berkas:

```ts
describe('bukaan', () => {
  const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

  it('tanpa identify: opening dan leftTheoryPly null', async () => {
    const r = await reviewGame({ pgn: FOOLS_MATE, engine: fakeEngine(), depth: 8 })
    expect(r.opening).toBeNull()
    expect(r.leftTheoryPly).toBeNull()
  })

  it('identify menerima langkah UCI dan hasilnya masuk ke ReviewResult', async () => {
    const seen: string[][] = []
    const r = await reviewGame({
      pgn: FOOLS_MATE,
      engine: fakeEngine(),
      depth: 8,
      identify: (moves) => (seen.push(moves), { opening: { eco: 'A00', name: "Barnes Opening: Fool's Mate" }, leftTheoryPly: 3 }),
    })
    expect(seen).toEqual([['f2f3', 'e7e5', 'g2g4', 'd8h4']])
    expect(r.opening).toEqual({ eco: 'A00', name: "Barnes Opening: Fool's Mate" })
    expect(r.leftTheoryPly).toBe(3)
  })

  it('isBook terisi: langkah teori berlabel Book, setelah keluar teori tidak lagi', async () => {
    const theory = new Set(parseGame(FOOLS_MATE, () => false).fens.slice(1, 3).map(epd)) // posisi setelah ply 1 dan 2
    const r = await reviewGame({
      pgn: FOOLS_MATE,
      engine: fakeEngine(),
      depth: 8,
      isBook: (e) => theory.has(e),
    })
    expect(r.moves.map((m) => m.label === 'book')).toEqual([true, true, false, false])
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/review.test.ts`
Expected: FAIL pada tiga tes baru (`identify` bukan opsi yang dikenal, `r.opening` undefined). Tes lama tetap lulus.

- [ ] **Step 3: Implementasi di `review.ts`**

Ganti impor tipe:

```ts
import type { Opening, PositionEval } from '@/shared/types/chess'
```

Ganti komentar `isBook` dan tambahkan `identify` di `ReviewOptions`:

```ts
  /** Posisi (EPD) ada di data teori? Bawaan: tidak pernah. Diisi `Eco.isBookPosition`. */
  isBook?: (epd: string) => boolean
  /** Bukaan terdalam dan ply pertama di luar teori. Bawaan: tidak ada. Diisi `Eco.identify`. */
  identify?: (uciMoves: string[]) => { opening: Opening | null; leftTheoryPly: number | null }
```

Ganti `ReviewResult`:

```ts
export type ReviewResult = GameClassification & {
  /** fens[i] = posisi setelah i ply (fens[0] = posisi awal). */
  fens: string[]
  evals: PositionEval[]
  opening: Opening | null
  /** Ply pertama (1-based) di luar teori; null bila seluruh game masih teori atau data bukaan tidak ada. */
  leftTheoryPly: number | null
}
```

Ganti baris `return { fens, evals, ...classifyGame(infos, evals) }` di `reviewGame`:

```ts
    const book = o.identify?.(infos.map((m) => m.uci)) ?? { opening: null, leftTheoryPly: null }
    return { fens, evals, ...classifyGame(infos, evals), opening: book.opening, leftTheoryPly: book.leftTheoryPly }
```

- [ ] **Step 4: Jalankan seluruh tes dan typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS seluruhnya, tanpa galat tipe. (Bila ada kode lain yang membuat objek `ReviewResult` secara literal, typecheck akan menunjuknya; di kode saat ini tidak ada.)

- [ ] **Step 5: Commit**

```bash
git add src/features/game-review/lib/review.ts src/features/game-review/lib/review.test.ts
git commit -m "feat(review): hasil review memuat bukaan dan titik keluar teori" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Hook memuat ECO, OpeningBadge, dan bagian Bukaan di ringkasan

**Files:**
- Create: `src/features/openings/components/OpeningBadge.tsx`
- Modify: `src/features/openings/index.ts`
- Modify: `src/features/game-review/hooks/useGameReview.ts`
- Modify: `src/features/game-review/components/Summary.tsx` (ganti seluruh berkas)
- Modify: `src/features/game-review/components/ReviewWorkbench.tsx` (satu baris `Summary`)
- Modify: `src/styles/theme.css` (tambah gaya badge di akhir)

**Interfaces:**
- Consumes: `loadEco`, `Eco` (Tugas 2), `ReviewOptions.identify` dan `ReviewResult.opening/leftTheoryPly` (Tugas 3), `Opening`.
- Produces: `OpeningBadge({ opening }: { opening: Opening | null })`, diekspor dari `@/features/openings`. Props baru `Summary`: `opening: Opening | null`, `leftTheoryPly: number | null`.

- [ ] **Step 1: Komponen `OpeningBadge`**

`src/features/openings/components/OpeningBadge.tsx`:

```tsx
import type { Opening } from '@/shared/types/chess'

/** Kode ECO dan nama bukaan; `null` berarti bukaan tidak dikenal. */
export function OpeningBadge({ opening }: { opening: Opening | null }) {
  if (!opening) return <span className="opening-badge">Bukaan tidak dikenal</span>
  return (
    <span className="opening-badge">
      <span className="mono">{opening.eco}</span> {opening.name}
    </span>
  )
}
```

Tambahkan di akhir `src/styles/theme.css`:

```css

/* ---------- Badge bukaan ---------- */
.opening-badge {
  display: inline-flex; flex-wrap: wrap; gap: 0.5rem; align-items: center;
  padding: 0.25rem 0.6rem; background: var(--color-paper); font-weight: 700;
  border: 2px solid var(--color-ink); border-radius: var(--radius-xs);
  box-shadow: 0 var(--lip-xs) 0 0 var(--color-ink);
}
.opening-badge .mono {
  background: var(--color-accent); border: 2px solid var(--color-ink);
  border-radius: var(--radius-xs); padding: 0 0.3rem;
}
```

`src/features/openings/index.ts` menjadi:

```ts
export { loadEco } from './lib/eco'
export type { Eco, Identified } from './lib/eco'
export { OpeningBadge } from './components/OpeningBadge'
```

- [ ] **Step 2: Hook memuat ECO**

Di `src/features/game-review/hooks/useGameReview.ts`:

Tambah impor setelah impor `createBrowserEngine`:

```ts
import { loadEco } from '@/features/openings'
```

Ganti isi `try` pada `start` (bagian engine dan `reviewGame`) menjadi:

```ts
      engine.current ??= await createBrowserEngine()
      // Gagal memuat data bukaan tidak boleh menggagalkan review: lanjut tanpa label Book dan badge.
      const eco = await loadEco().catch(() => null)
      const result = await reviewGame({
        pgn,
        engine: engine.current,
        depth,
        signal: mine.signal,
        isBook: eco?.isBookPosition,
        identify: eco?.identify,
        beforeEach: whenVisible,
        onProgress: (done, total) => isCurrent() && setState({ status: 'running', done, total }),
      })
      if (isCurrent()) setState({ status: 'done', result })
```

- [ ] **Step 3: `Summary` dengan bagian Bukaan**

Ganti seluruh isi `src/features/game-review/components/Summary.tsx`:

```tsx
import { OpeningBadge } from '@/features/openings'
import type { AnalyzedMove, Opening } from '@/shared/types/chess'
import { keyMoments, LABEL_META, LABEL_ORDER, labelCounts } from '../lib/labelMeta'
import { LabelBadge } from './LabelBadge'

type Props = {
  moves: AnalyzedMove[]
  accuracy: { white: number | null; black: number | null }
  opening: Opening | null
  leftTheoryPly: number | null
  onSelect: (ply: number) => void
}

const fmt = (a: number | null) => (a === null ? '–' : a.toFixed(1))
const notation = (ply: number, san: string) => `${Math.ceil(ply / 2)}${ply % 2 === 1 ? '.' : '...'} ${san}`

export function Summary({ moves, accuracy, opening, leftTheoryPly, onSelect }: Props) {
  const counts = labelCounts(moves)
  const moments = keyMoments(moves)
  return (
    <div className="summary">
      <h3>Bukaan</h3>
      <p>
        <OpeningBadge opening={opening} />
      </p>
      {leftTheoryPly !== null && (
        <>
          <p>Keluar teori di:</p>
          <ul className="moments">
            <li>
              <button type="button" className="move-btn" onClick={() => onSelect(leftTheoryPly)}>
                <span className="mono">{notation(leftTheoryPly, moves[leftTheoryPly - 1].san)}</span>
              </button>
            </li>
          </ul>
        </>
      )}
      <h3>Ringkasan</h3>
      <div className="card">
        <table aria-label="Ringkasan label dan akurasi per pemain">
          <thead>
            <tr><th scope="col">Label</th><th scope="col">Putih</th><th scope="col">Hitam</th></tr>
          </thead>
          <tbody>
            <tr><th scope="row">Akurasi</th><td className="mono">{fmt(accuracy.white)}</td><td className="mono">{fmt(accuracy.black)}</td></tr>
            {LABEL_ORDER.map((l) => (
              <tr key={l}>
                <th scope="row"><LabelBadge label={l} /> {LABEL_META[l].name}</th>
                <td className="mono">{counts.white[l]}</td>
                <td className="mono">{counts.black[l]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Momen kunci</h3>
      {moments.length === 0 ? (
        <p>Tidak ada kesalahan besar.</p>
      ) : (
        <ul className="moments">
          {moments.map((m) => (
            <li key={m.ply}>
              <button type="button" className="move-btn" onClick={() => onSelect(m.ply)}>
                <span className="mono">{notation(m.ply, m.san)}</span>
                <LabelBadge label={m.label} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
```

Di `ReviewWorkbench.tsx`, ganti baris `Summary`:

```tsx
            <Summary moves={result.moves} accuracy={result.accuracy} opening={result.opening} leftTheoryPly={result.leftTheoryPly} onSelect={setPly} />
```

- [ ] **Step 4: Typecheck dan tes**

Run: `npm run typecheck && npm test`
Expected: tanpa galat, semua tes lulus.

- [ ] **Step 5: Periksa di browser**

Run (latar belakang): `npm run dev` lalu buka `http://localhost:3000/` (saat ini `/` masih workbench). Tekan **Contoh**, lalu **Analisis** (depth 12 sekitar 1–5 detik).

Harus terlihat:
- Bagian **Bukaan** di ringkasan: badge `C41 Philidor Defense`, dan "Keluar teori di: `4... Bxf3`". Menekan tombol itu melompat ke langkah 8.
- Daftar langkah: ply 1 sampai 7 berlabel Book, ply 8 dan seterusnya bukan Book.
- Tab Network: `/eco.json` diminta sekali. Menganalisis ulang tidak mengambilnya lagi.
- Tahan `/eco.json` (DevTools, Network, blokir URL), muat ulang, analisis: review tetap selesai, tanpa label Book, badge "Bukaan tidak dikenal", tanpa galat di layar.

Hentikan server dev setelah selesai (hanya proses yang Anda mulai).

- [ ] **Step 6: Commit**

```bash
git add src/features/openings/components/OpeningBadge.tsx src/features/openings/index.ts src/features/game-review/hooks/useGameReview.ts src/features/game-review/components/Summary.tsx src/features/game-review/components/ReviewWorkbench.tsx src/styles/theme.css
git commit -m "feat(review): badge bukaan, titik keluar teori, dan label Book dari data ECO" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Penyimpanan review (`history.ts`)

**Files:**
- Create: `src/features/game-review/lib/history.ts`
- Test: `src/features/game-review/lib/history.test.ts`

**Interfaces:**
- Consumes: `ReviewResult` dari `./review`, `Opening`.
- Produces (dipakai Tugas 7):
  - `type KV = Pick<Storage, 'getItem' | 'setItem'>`
  - `type GameSummary = { white: string; black: string; result: string; accuracy: ReviewResult['accuracy']; opening: Opening | null }`
  - `type SavedGame = { id: string; savedAt: number; pgn: string; depth: number; summary: GameSummary; result: ReviewResult }`
  - `makeSavedGame(pgn: string, depth: number, result: ReviewResult, now?: number): SavedGame`
  - `listGames(kv: KV): SavedGame[]`, `getGame(kv: KV, id: string): SavedGame | undefined`
  - `saveGame(kv: KV, game: SavedGame): boolean` (true bila tersimpan; tidak pernah melempar)
  - `removeGame(kv: KV, id: string): void`
  - `browserStorage(): KV | null`
  - konstanta `STORAGE_KEY = 'le-chess:reviews:v1'`, `MAX_GAMES = 10`

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/game-review/lib/history.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import {
  getGame, listGames, makeSavedGame, MAX_GAMES, removeGame, saveGame, STORAGE_KEY, type KV, type SavedGame,
} from './history'
import type { ReviewResult } from './review'

const RESULT: ReviewResult = {
  fens: [], evals: [], moves: [], accuracy: { white: 91.2, black: 78.5 },
  opening: { eco: 'C41', name: 'Philidor Defense' }, leftTheoryPly: 8,
}

/** Penyimpanan di memori; `limit` meniru kuota: setItem melempar bila nilai lebih panjang. */
function memory(limit = Infinity): KV & { raw: () => string | null; put: (v: string) => void } {
  let v: string | null = null
  return {
    getItem: () => v,
    setItem: (_k, val) => {
      if (val.length > limit) throw new Error('QuotaExceededError')
      v = val
    },
    raw: () => v,
    put: (x) => { v = x },
  }
}

/** Game uji dengan id dan PGN yang pasti (panjang id sama agar ukuran tersimpan terduga). */
const game = (n: number, depth = 14): SavedGame => ({
  ...makeSavedGame(`pgn-${n}`, depth, RESULT, 1_000 + n),
  id: `id-${n}`,
})

describe('makeSavedGame', () => {
  it('membaca nama pemain dan hasil dari header PGN', () => {
    const pgn = '[White "Magnus"]\n[Black "Hikaru"]\n[Result "1-0"]\n\n1. e4 e5 1-0'
    const g = makeSavedGame(pgn, 14, RESULT, 5)
    expect(g.summary).toEqual({
      white: 'Magnus', black: 'Hikaru', result: '1-0',
      accuracy: { white: 91.2, black: 78.5 }, opening: { eco: 'C41', name: 'Philidor Defense' },
    })
    expect(g).toMatchObject({ pgn, depth: 14, savedAt: 5, result: RESULT })
    expect(g.id).toMatch(/^[0-9a-z]+-[0-9a-z]+$/)
  })

  it('tanpa header (atau "?"): Putih, Hitam, "*"', () => {
    expect(makeSavedGame('1. e4 e5', 12, RESULT, 5).summary).toMatchObject({ white: 'Putih', black: 'Hitam', result: '*' })
    expect(makeSavedGame('bukan pgn', 12, RESULT, 5).summary).toMatchObject({ white: 'Putih', black: 'Hitam', result: '*' })
  })
})

describe('penyimpanan', () => {
  it('menyimpan dan membaca, terbaru di depan', () => {
    const kv = memory()
    saveGame(kv, game(1))
    saveGame(kv, game(2))
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-2', 'id-1'])
    expect(getGame(kv, 'id-1')?.pgn).toBe('pgn-1')
    expect(getGame(kv, 'tidak-ada')).toBeUndefined()
    expect(JSON.parse(kv.raw()!).version).toBe(1)
  })

  it(`maksimal ${MAX_GAMES} game: yang tertua dibuang`, () => {
    const kv = memory()
    for (let n = 1; n <= 12; n++) saveGame(kv, game(n))
    const ids = listGames(kv).map((g) => g.id)
    expect(ids).toHaveLength(MAX_GAMES)
    expect(ids[0]).toBe('id-12')
    expect(ids).not.toContain('id-1')
    expect(ids).not.toContain('id-2')
  })

  it('PGN dan depth yang sama menggantikan entri lama; depth berbeda terpisah', () => {
    const kv = memory()
    saveGame(kv, game(1, 14))
    saveGame(kv, game(2, 14))
    saveGame(kv, { ...game(3, 14), pgn: 'pgn-1' }) // PGN sama dengan game 1, depth sama
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-3', 'id-2'])
    saveGame(kv, { ...game(4, 18), pgn: 'pgn-2' }) // PGN sama dengan game 2, depth berbeda
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-4', 'id-3', 'id-2'])
  })

  it('removeGame menghapus satu entri', () => {
    const kv = memory()
    saveGame(kv, game(1))
    saveGame(kv, game(2))
    removeGame(kv, 'id-1')
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-2'])
  })
})

describe('data rusak dan kuota', () => {
  it('JSON rusak, versi tidak cocok, atau entri cacat dibaca sebagai kosong', () => {
    const kv = memory()
    kv.put('{bukan json')
    expect(listGames(kv)).toEqual([])
    kv.put(JSON.stringify({ version: 2, games: [game(1)] }))
    expect(listGames(kv)).toEqual([])
    kv.put(JSON.stringify({ version: 1, games: [{ id: 'x' }, game(1)] }))
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-1'])
  })

  it('setelah data rusak, menyimpan tetap berhasil', () => {
    const kv = memory()
    kv.put('{bukan json')
    expect(saveGame(kv, game(1))).toBe(true)
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-1'])
  })

  it('kuota penuh: entri tertua dibuang sampai muat', () => {
    const limit = JSON.stringify({ version: 1, games: [game(2), game(1)] }).length
    const kv = memory(limit)
    expect(saveGame(kv, game(1))).toBe(true)
    expect(saveGame(kv, game(2))).toBe(true)
    expect(saveGame(kv, game(3))).toBe(true) // [3, 2, 1] terlalu besar -> buang 1
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-3', 'id-2'])
  })

  it('game yang sendirian pun tidak muat: false, data lama tidak berubah', () => {
    const kv = memory(JSON.stringify({ version: 1, games: [game(1)] }).length)
    expect(saveGame(kv, game(1))).toBe(true)
    const big = { ...game(2), pgn: 'x'.repeat(10_000) }
    expect(saveGame(kv, big)).toBe(false)
    expect(listGames(kv).map((g) => g.id)).toEqual(['id-1'])
  })

  it('kunci penyimpanan sesuai spec', () => {
    expect(STORAGE_KEY).toBe('le-chess:reviews:v1')
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/history.test.ts`
Expected: FAIL, tidak bisa menemukan `./history`.

- [ ] **Step 3: Implementasi**

`src/features/game-review/lib/history.ts`:

```ts
import { Chess } from 'chess.js'
import type { Opening } from '@/shared/types/chess'
import type { ReviewResult } from './review'

export const STORAGE_KEY = 'le-chess:reviews:v1'
export const MAX_GAMES = 10

/** Bagian `Storage` yang dipakai; memudahkan tes tanpa browser. */
export type KV = Pick<Storage, 'getItem' | 'setItem'>

export type GameSummary = {
  white: string
  black: string
  result: string
  accuracy: ReviewResult['accuracy']
  opening: Opening | null
}

export type SavedGame = {
  id: string
  savedAt: number
  pgn: string
  depth: number
  summary: GameSummary
  result: ReviewResult
}

const named = (v: string | undefined, fallback: string) => (v && v !== '?' ? v : fallback)

export function makeSavedGame(pgn: string, depth: number, result: ReviewResult, now: number = Date.now()): SavedGame {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    // PGN sudah lolos review, tetapi header tidak boleh membuat penyimpanan gagal.
  }
  const h = chess.getHeaders()
  return {
    // Bukan crypto.randomUUID: tidak tersedia di HTTP non-localhost (uji di HP lewat IP laptop).
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: now,
    pgn,
    depth,
    summary: {
      white: named(h.White, 'Putih'),
      black: named(h.Black, 'Hitam'),
      result: h.Result ?? '*',
      accuracy: result.accuracy,
      opening: result.opening,
    },
    result,
  }
}

const isSaved = (g: unknown): g is SavedGame => {
  const x = g as SavedGame | null
  return !!x && typeof x.id === 'string' && typeof x.pgn === 'string' && !!x.summary && Array.isArray(x.result?.moves)
}

function read(kv: KV): SavedGame[] {
  try {
    const data = JSON.parse(kv.getItem(STORAGE_KEY) ?? 'null')
    return data?.version === 1 && Array.isArray(data.games) ? data.games.filter(isSaved) : []
  } catch {
    return []
  }
}

function write(kv: KV, games: SavedGame[]): boolean {
  try {
    kv.setItem(STORAGE_KEY, JSON.stringify({ version: 1, games }))
    return true
  } catch {
    return false
  }
}

export const listGames = read
export const getGame = (kv: KV, id: string) => read(kv).find((g) => g.id === id)

/**
 * Menyimpan di depan daftar. PGN dan depth yang sama menggantikan entri lama; maksimal MAX_GAMES.
 * Kuota penuh: entri tertua dibuang sampai muat. Bila game sendirian pun tidak muat, penyimpanan tidak berubah.
 */
export function saveGame(kv: KV, game: SavedGame): boolean {
  const rest = read(kv).filter((g) => !(g.pgn === game.pgn && g.depth === game.depth))
  let games = [game, ...rest].slice(0, MAX_GAMES)
  while (!write(kv, games)) {
    if (games.length <= 1) return false
    games = games.slice(0, -1)
  }
  return true
}

export function removeGame(kv: KV, id: string): void {
  write(kv, read(kv).filter((g) => g.id !== id))
}

/** `localStorage`, atau null bila tidak tersedia (mode privat tertentu, atau tanpa window). */
export function browserStorage(): KV | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/game-review/lib/history.test.ts`
Expected: PASS (semua tes).

- [ ] **Step 5: Typecheck, ekspor, dan commit**

Ganti isi `src/features/game-review/index.ts`:

```ts
export { ReviewWorkbench } from './components/ReviewWorkbench'
export { browserStorage, listGames, removeGame } from './lib/history'
export type { SavedGame } from './lib/history'
```

Run: `npm run typecheck && npm test` (Expected: tanpa galat, semua lulus).

```bash
git add src/features/game-review/lib/history.ts src/features/game-review/lib/history.test.ts src/features/game-review/index.ts
git commit -m "feat(review): simpan 10 review terakhir di localStorage" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Explorer bukaan dan rute `/openings`

**Files:**
- Modify: `src/shared/components/board/Board.tsx` (mode interaktif opsional)
- Create: `src/features/openings/components/OpeningExplorer.tsx`
- Modify: `src/features/openings/index.ts` (ekspor `OpeningExplorer`)
- Create: `src/routes/openings.tsx`
- Modify: `src/styles/theme.css` (gaya explorer)
- Modify: `src/routeTree.gen.ts` (dibuat ulang oleh build)

**Interfaces:**
- Consumes: `loadEco`, `Eco`, `OpeningBadge`, `Board`, `Button`.
- Produces: `Board` menerima prop opsional `interactive?: { dests: Map<Key, Key[]>; onMove: (uci: string) => void }` (UCI tanpa promosi). `OpeningExplorer()` tanpa prop. Rute `/openings`.

- [ ] **Step 1: Board interaktif**

Di `src/shared/components/board/Board.tsx`:

Tambah ke `type Props` (setelah `check`):

```ts
  /** Bila ada, papan bisa dimainkan: `dests` = langkah legal per petak asal, `onMove` menerima UCI tanpa promosi. */
  interactive?: { dests: Map<Key, Key[]>; onMove: (uci: string) => void }
```

Ganti `export function Board(...)` sampai akhir berkas dengan:

```tsx
export function Board({ fen, lastMove, bestMove, orientation = 'white', check, interactive }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const onMove = useRef(interactive?.onMove)
  onMove.current = interactive?.onMove
  const dests = interactive?.dests

  useEffect(() => {
    api.current = Chessground(el.current!, {
      viewOnly: true,
      coordinates: true,
      animation: { enabled: false },
      premovable: { enabled: false },
      movable: { free: false, color: 'both', events: { after: (orig, dest) => onMove.current?.(orig + dest) } },
    })
    return () => {
      api.current?.destroy()
      api.current = null
    }
  }, [])

  const checked = check ? (fen.split(' ')[1] === 'b' ? 'black' : 'white') : undefined

  useEffect(() => {
    const best = bestMove ? squares(bestMove) : null
    api.current?.set({
      fen,
      orientation,
      check: checked,
      viewOnly: !dests,
      movable: { dests: dests ?? new Map() },
      lastMove: lastMove ? squares(lastMove) : undefined,
      drawable: { autoShapes: !best ? [] : isKnightMove(best) ? [knightArrow(best, orientation)] : [{ orig: best[0], dest: best[1], brush: 'green' }] },
    })
  }, [fen, lastMove, bestMove, orientation, checked, dests])

  return (
    <div className="board-frame">
      <div ref={el} className="board" data-check={checked} />
    </div>
  )
}
```

Perbarui komentar di atas fungsi: `/** Papan hanya-lihat, atau bisa dimainkan bila `interactive` diberikan. Satu-satunya berkas ...`. (ubah kalimat pertamanya saja, sisanya tetap.)

- [ ] **Step 2: Komponen `OpeningExplorer`**

`src/features/openings/components/OpeningExplorer.tsx`:

```tsx
import { useEffect, useMemo, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import type { Key } from 'chessground/types'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { loadEco, type Eco } from '../lib/eco'
import { OpeningBadge } from './OpeningBadge'

const epdOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const parseUci = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

function replay(path: string[]) {
  const chess = new Chess()
  for (const u of path) chess.move(parseUci(u)) // path hanya berisi langkah legal
  return chess
}

export function OpeningExplorer() {
  const [eco, setEco] = useState<Eco | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [path, setPath] = useState<string[]>([])

  useEffect(() => {
    let live = true
    setFailed(false)
    loadEco().then(
      (e) => live && setEco(e),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [attempt])

  const chess = useMemo(() => replay(path), [path])
  const fen = chess.fen()
  const epd = epdOf(fen)

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    for (const m of chess.moves({ verbose: true })) map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    return map
  }, [chess])

  const identified = useMemo(() => (eco ? eco.identify(path) : null), [eco, path])
  const inTheory = eco ? eco.isBookPosition(epd) : false

  const rows = useMemo(() => {
    if (!eco) return []
    return eco
      .nextMoves(epd)
      .map((uci) => {
        const c = new Chess(fen)
        const m = c.move(parseUci(uci))
        return { uci, san: m.san, name: eco.openingAt(epdOf(c.fen()))?.name ?? null }
      })
      .sort((a, b) => a.san.localeCompare(b.san))
  }, [eco, epd, fen])

  const play = (uci: string) => setPath((p) => [...p, uci])
  const onBoardMove = (uci: string) => {
    const to = uci.slice(2, 4)
    const pawn = chess.get(uci.slice(0, 2) as Square)?.type === 'p'
    // ponytail: promosi selalu ke ratu (data ECO tidak memuat promosi bawah); dialog pilihan bila nanti dibutuhkan.
    play(pawn && (to[1] === '8' || to[1] === '1') ? `${uci}q` : uci)
  }

  const text = chess.history().map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${s}` : s)).join(' ')

  return (
    <main className="page">
      <h1>Bukaan</h1>
      <section className="review" aria-label="Explorer bukaan">
        <div className="board-col">
          <Board
            fen={fen}
            lastMove={path.at(-1)}
            check={chess.inCheck()}
            interactive={{ dests, onMove: onBoardMove }}
          />
          <div className="row nav">
            <Button variant="outline" aria-label="Ke awal" disabled={!path.length} onClick={() => setPath([])}>⏮</Button>
            <Button variant="outline" aria-label="Mundur" disabled={!path.length} onClick={() => setPath((p) => p.slice(0, -1))}>◀</Button>
          </div>
        </div>
        <div className="side-col">
          <div className="card explorer-info" aria-live="polite">
            {eco && path.length > 0 && <OpeningBadge opening={identified?.opening ?? null} />}
            <p className="mono">{text || 'Posisi awal'}</p>
          </div>
          <div className="card explorer-moves" aria-live="polite">
            {failed ? (
              <>
                <p role="alert" className="error">Data bukaan gagal dimuat. Papan tetap bisa dimainkan.</p>
                <Button onClick={() => setAttempt((a) => a + 1)}>Coba lagi</Button>
              </>
            ) : !eco ? (
              <p>Memuat data bukaan…</p>
            ) : !inTheory ? (
              <p>Di luar teori ECO.</p>
            ) : rows.length === 0 ? (
              <p>Tidak ada lanjutan di data ECO.</p>
            ) : (
              <ul>
                {rows.map((r) => (
                  <li key={r.uci}>
                    <button type="button" className="move-btn" onClick={() => play(r.uci)}>
                      <span className="mono">{r.san}</span>
                      <span>{r.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
```

Tambahkan ke `src/features/openings/index.ts`:

```ts
export { OpeningExplorer } from './components/OpeningExplorer'
```

Tambahkan di akhir `src/styles/theme.css`:

```css

/* ---------- Explorer bukaan ---------- */
.explorer-info { display: grid; gap: 0.6rem; padding: 0.75rem; justify-items: start; }
.explorer-info p { margin: 0; font-weight: 700; overflow-wrap: anywhere; }
.explorer-moves { display: grid; gap: 0.6rem; padding: 0.6rem; max-height: 24rem; overflow: auto; justify-items: start; }
.explorer-moves p { margin: 0; font-weight: 700; }
.explorer-moves ul { list-style: none; margin: 0; padding: 0 0 var(--lip-sm); display: grid; gap: 0.5rem; width: 100%; }
```

- [ ] **Step 3: Rute dan pembuatan ulang pohon rute**

`src/routes/openings.tsx`:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { OpeningExplorer } from '@/features/openings'

export const Route = createFileRoute('/openings')({ component: OpeningExplorer })
```

Run: `npm run build`
Expected: build sukses dan `src/routeTree.gen.ts` memuat `/openings` (`git diff --stat src/routeTree.gen.ts` menunjukkan perubahan).

- [ ] **Step 4: Typecheck dan tes**

Run: `npm run typecheck && npm test`
Expected: tanpa galat, semua tes lulus.

- [ ] **Step 5: Periksa di browser**

Run (latar belakang): `npm run dev`, buka `http://localhost:3000/openings`.

Harus terlihat dan berfungsi:
- Papan posisi awal, "Posisi awal", dan 20 langkah di daftar (urut abjad: `a3`, `a4`, `b3`, …) dengan nama bukaan di tiap baris (mis. `e4` dengan "King's Pawn Game").
- Klik `e4`: papan maju, badge `B00 King's Pawn Game`, teks `1. e4`, daftar jadi 19 balasan. Seret bidak di papan (mis. `e7` ke `e5`) juga maju; badge `C20 …`.
- Mainkan roke dalam teori (mis. Ruy Lopez ke `O-O`): bidak benteng ikut pindah.
- Mainkan langkah di luar ECO (mis. dari posisi awal `Nh3` lalu `h5`): daftar berganti "Di luar teori ECO.", badge tetap nama terakhir (Amar Opening), Mundur mengembalikan.
- ⏮ dan ◀ nonaktif di posisi awal. Pada halaman sempit (DevTools mode HP, 390px) daftar berada di bawah papan dan semua tombol setinggi minimal 44px.
- Blokir `/eco.json` di DevTools, muat ulang: muncul pesan galat dan "Coba lagi"; papan tetap bisa dimainkan. Buka blokir, tekan "Coba lagi": daftar muncul tanpa muat ulang halaman.

Hentikan server dev setelah selesai.

- [ ] **Step 6: Commit**

```bash
git add src/shared/components/board/Board.tsx src/features/openings src/routes/openings.tsx src/routeTree.gen.ts src/styles/theme.css
git commit -m "feat(openings): explorer bukaan di /openings dari data ECO" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Header, beranda, rute `/review`, dan game terakhir

**Files:**
- Create: `src/shared/components/SiteHeader.tsx`
- Create: `src/features/home/index.ts`, `src/features/home/components/Home.tsx`, `src/features/home/components/RecentGames.tsx`
- Create: `src/routes/review.tsx`
- Modify: `src/routes/__root.tsx`, `src/routes/index.tsx`
- Modify: `src/features/game-review/hooks/useGameReview.ts` (simpan hasil, `show`)
- Modify: `src/features/game-review/components/ReviewWorkbench.tsx` (`gameId`, judul, navigate)
- Modify: `src/styles/theme.css` (header, beranda)
- Modify: `src/routeTree.gen.ts` (dibuat ulang oleh build)

**Interfaces:**
- Consumes: `browserStorage`, `getGame`, `listGames`, `makeSavedGame`, `removeGame`, `saveGame`, `SavedGame` (Tugas 5), `ReviewResult`, `Route` bertipe dari TanStack Router.
- Produces: `useGameReview()` mengembalikan juga `show(result: ReviewResult): void` (menampilkan hasil tersimpan tanpa engine dan tanpa menyimpan ulang). `ReviewWorkbench({ gameId }: { gameId?: string })`. Rute `/review` dengan search `{ game?: string }`.

- [ ] **Step 1: Hook menyimpan hasil dan menyediakan `show`**

Di `src/features/game-review/hooks/useGameReview.ts`:

Tambah impor:

```ts
import { browserStorage, makeSavedGame, saveGame } from '../lib/history'
```

Ganti baris `if (isCurrent()) setState({ status: 'done', result })` (hasil Tugas 4) dengan:

```ts
      if (isCurrent()) {
        setState({ status: 'done', result })
        const store = browserStorage()
        if (store) saveGame(store, makeSavedGame(pgn, depth, result)) // gagal simpan tidak mengganggu review
      }
```

Tambah setelah definisi `cancel`:

```ts
  /** Menampilkan hasil tersimpan: tanpa engine, tanpa menyimpan ulang. */
  const show = useCallback((result: ReviewResult) => {
    controller.current?.abort()
    controller.current = null // analisis yang sedang jalan dianggap usang dan tidak mengubah state lagi
    setState({ status: 'done', result })
  }, [])
```

Ubah return menjadi `return { state, start, cancel, show }`.

- [ ] **Step 2: `ReviewWorkbench` menerima `gameId`**

Di `src/features/game-review/components/ReviewWorkbench.tsx`:

Tambah impor di atas:

```tsx
import { useNavigate } from '@tanstack/react-router'
```

dan setelah impor `useGameReview`:

```tsx
import { browserStorage, getGame } from '../lib/history'
```

Ganti blok dari `export function ReviewWorkbench() {` sampai `const { state, start, cancel } = useGameReview()` (tiga baris `useState` di antaranya ikut digantikan) dengan:

```tsx
export function ReviewWorkbench({ gameId }: { gameId?: string }) {
  const [pgn, setPgn] = useState('')
  const [depth, setDepth] = useState<number>(CONFIG.depth.desktop)
  const [ply, setPly] = useState(0)
  const [missing, setMissing] = useState(false)
  const navigate = useNavigate()
  const { state, start, cancel, show } = useGameReview()
```

Tambah efek ini **setelah** efek `setPly(0)` (urutan penting: efek depth bawaan harus jalan lebih dulu agar depth game tersimpan menang):

```tsx
  // Membuka game tersimpan (?game=<id>) tanpa menjalankan engine.
  useEffect(() => {
    if (!gameId) {
      setMissing(false)
      return
    }
    const store = browserStorage()
    const saved = store ? getGame(store, gameId) : undefined
    if (!saved) {
      setMissing(true)
      return
    }
    setMissing(false)
    setPgn(saved.pgn)
    setDepth(saved.depth)
    show(saved.result)
  }, [gameId, show])
```

Ganti `<h1>le-chess</h1>` dengan:

```tsx
      <h1>Review game</h1>
      {missing && <p role="alert" className="error">Game tersimpan tidak ditemukan. Tempel PGN untuk menganalisis.</p>}
```

Ganti `onClick` tombol Analisis:

```tsx
          <Button onClick={() => { const d = clampDepth(depth); setDepth(d); navigate({ to: '/review', search: {}, replace: true }); start(pgn, d) }} disabled={running || !pgn.trim()}>Analisis</Button>
```

(`navigate` menghapus `?game=` agar muat ulang tidak membuka game lama.)

- [ ] **Step 3: Rute `/review`**

`src/routes/review.tsx`:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { ReviewWorkbench } from '@/features/game-review'

export const Route = createFileRoute('/review')({
  validateSearch: (s: Record<string, unknown>): { game?: string } => (typeof s.game === 'string' ? { game: s.game } : {}),
  component: Review,
})

function Review() {
  return <ReviewWorkbench gameId={Route.useSearch().game} />
}
```

- [ ] **Step 4: Header situs**

`src/shared/components/SiteHeader.tsx`:

```tsx
import { Link } from '@tanstack/react-router'

export function SiteHeader() {
  return (
    <header className="site-header">
      <nav aria-label="Utama">
        <Link to="/" className="site-logo">le-chess</Link>
        <Link to="/review" className="site-link">Review</Link>
        <Link to="/openings" className="site-link">Bukaan</Link>
      </nav>
    </header>
  )
}
```

Di `src/routes/__root.tsx`: tambah impor `import { SiteHeader } from '@/shared/components/SiteHeader'`; ganti `title: 'TanStack Start Starter'` dengan `title: 'le-chess'`; ganti `<html lang="en">` dengan `<html lang="id">`; dan sisipkan `<SiteHeader />` tepat sebelum `{children}` di dalam `<body>`.

- [ ] **Step 5: Beranda**

`src/features/home/components/RecentGames.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, listGames, removeGame, type SavedGame } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'

const fmtAcc = (a: number | null) => (a === null ? '–' : a.toFixed(1))
const fmtDate = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

export function RecentGames() {
  // null = belum dibaca. localStorage hanya ada di klien, jadi dibaca setelah mount.
  const [games, setGames] = useState<SavedGame[] | null>(null)
  useEffect(() => {
    const store = browserStorage()
    setGames(store ? listGames(store) : [])
  }, [])

  const remove = (id: string) => {
    const store = browserStorage()
    if (!store) return
    removeGame(store, id)
    setGames(listGames(store))
  }

  if (games === null) return null
  return (
    <section aria-label="Game terakhir" className="recent">
      <h2>Game terakhir</h2>
      {games.length === 0 ? (
        <p>Belum ada game. Mulai dari Review game.</p>
      ) : (
        <ul className="recent-list">
          {games.map((g) => (
            <li key={g.id} className="recent-item">
              <Link to="/review" search={{ game: g.id }} className="recent-link">
                <strong>{g.summary.white} vs {g.summary.black}</strong>
                <span className="mono">{g.summary.result}</span>
                <span>{g.summary.opening?.name ?? 'Bukaan tidak dikenal'}</span>
                <span className="mono">{fmtAcc(g.summary.accuracy.white)} / {fmtAcc(g.summary.accuracy.black)}</span>
                <span>{fmtDate(g.savedAt)}</span>
              </Link>
              <Button
                variant="outline"
                size="icon"
                aria-label={`Hapus ${g.summary.white} vs ${g.summary.black}`}
                onClick={() => remove(g.id)}
              >
                ✕
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
```

`src/features/home/components/Home.tsx`:

```tsx
import { Link } from '@tanstack/react-router'
import { RecentGames } from './RecentGames'

export function Home() {
  return (
    <main className="page">
      <section className="hero">
        <h1>le-chess</h1>
        <p>Analisis game catur dengan Stockfish langsung di browsermu, lalu jelajahi bukaan.</p>
      </section>
      <div className="feature-grid">
        <Link to="/review" className="feature-card">
          <h2>Review game</h2>
          <p>Tempel PGN, lihat label tiap langkah, akurasi, dan bukaan yang dimainkan.</p>
        </Link>
        <Link to="/openings" className="feature-card">
          <h2>Jelajah bukaan</h2>
          <p>Telusuri jalur bukaan beserta nama dan kode ECO-nya.</p>
        </Link>
      </div>
      <RecentGames />
    </main>
  )
}
```

`src/features/home/index.ts`:

```ts
export { Home } from './components/Home'
```

Ganti isi `src/routes/index.tsx`:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { Home } from '@/features/home'

export const Route = createFileRoute('/')({ component: Home })
```

- [ ] **Step 6: Gaya header dan beranda**

Tambahkan di akhir `src/styles/theme.css`:

```css

/* ---------- Header situs ---------- */
.site-header { background: var(--color-accent); border-bottom: var(--border-w) solid var(--color-ink); }
.site-header nav {
  max-width: 1100px; margin: 0 auto; padding: 0.5rem 1rem;
  display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem;
}
.site-header a {
  display: inline-flex; align-items: center; min-height: 44px; color: inherit; text-decoration: none;
  font-weight: 800; text-transform: uppercase;
}
.site-logo { font-size: 1.25rem; font-weight: 900; letter-spacing: -0.02em; margin-right: auto; }
.site-link {
  font-size: 0.85rem; padding: 0 0.75rem;
  border: var(--border-w) solid transparent; border-radius: var(--radius-sm);
}
.site-link[data-status='active'] {
  border-color: var(--color-ink); background: var(--color-paper); box-shadow: 0 var(--lip-sm) 0 0 var(--color-ink);
}

/* ---------- Beranda ---------- */
.page h2 { font-weight: 900; font-size: 1.25rem; text-transform: uppercase; margin: 0; }
.hero { display: grid; gap: 0.5rem; }
.hero p { margin: 0; font-size: 1.1rem; max-width: 40rem; }
.feature-grid { display: grid; gap: 1.25rem; }
@media (min-width: 700px) { .feature-grid { grid-template-columns: 1fr 1fr; } }
.feature-card {
  display: grid; gap: 0.4rem; padding: 1rem; color: inherit; text-decoration: none; background: #fff;
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-ui); box-shadow: 0 var(--lip) 0 0 var(--color-ink);
  transition: translate var(--press-ms) ease-out, box-shadow var(--press-ms) ease-out, filter var(--press-ms) ease-out;
}
.feature-card p { margin: 0; }
.feature-card:hover { filter: brightness(1.05); background: var(--color-accent); }
.feature-card:active { translate: 0 var(--lip); box-shadow: 0 0 0 0 var(--color-ink); filter: none; }
.recent { display: grid; gap: 0.75rem; }
.recent p { margin: 0; }
.recent-list { list-style: none; margin: 0; padding: 0 0 var(--lip-sm); display: grid; gap: 0.75rem; }
.recent-item { display: flex; gap: 0.6rem; align-items: center; }
.recent-link {
  flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.9rem;
  min-height: 44px; padding: 0.4rem 0.75rem; color: inherit; text-decoration: none; background: #fff;
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-sm); box-shadow: 0 var(--lip-sm) 0 0 var(--color-ink);
  transition: translate var(--press-ms) ease-out, box-shadow var(--press-ms) ease-out, filter var(--press-ms) ease-out;
}
.recent-link:hover { filter: brightness(1.05); background: var(--color-accent); }
.recent-link:active { translate: 0 var(--lip-sm); box-shadow: 0 0 0 0 var(--color-ink); filter: none; }
```

- [ ] **Step 7: Bangun ulang pohon rute, typecheck, tes**

Run: `npm run build && npm run typecheck && npm test`
Expected: build sukses (`src/routeTree.gen.ts` kini memuat `/`, `/review`, `/openings`), tanpa galat tipe, semua tes lulus. Bila `Link to="/review" search={{ game: g.id }}` ditolak tipe, periksa `validateSearch` di `review.tsx` dan jalankan ulang `npm run build`.

- [ ] **Step 8: Periksa di browser**

Run (latar belakang): `npm run dev`. Bersihkan data lama: di Console `localStorage.removeItem('le-chess:reviews:v1')`.

1. `http://localhost:3000/`: hero, dua kartu fitur, "Game terakhir" dengan teks kosong. Tab browser berjudul `le-chess`. Header: logo, Review, Bukaan; di `/review` tautan Review bergaya aktif (kalau gaya aktif tidak muncul, periksa atribut `data-status` pada `<a>` di DevTools dan sesuaikan selektor `.site-link[...]`).
2. Kartu "Review game" membuka `/review` (judul "Review game"). Tekan **Contoh**, **Analisis**: hasil muncul dan URL tetap `/review`.
3. Klik logo: beranda menampilkan satu baris "Putih vs Hitam, hasil (`1-0` atau `*`), Philidor Defense, akurasi, tanggal". (Contoh PGN tanpa header, jadi nama bawaan; hasil bergantung pada cara `chess.js` membaca token akhir, keduanya wajar.)
4. Klik baris itu: `/review?game=<id>` terbuka **seketika** (tanpa bar progres), PGN dan depth terisi, hasil dan badge bukaan sama seperti tadi. Menekan **Analisis** lagi membuat URL kembali ke `/review` dan daftar tidak menggandakan (PGN dan depth sama menggantikan entri lama).
5. Buka `/review?game=tidak-ada`: pesan "Game tersimpan tidak ditemukan…" dan form PGN tetap bisa dipakai.
6. Di beranda, tombol ✕ menghapus baris dan kembali ke keadaan kosong.
7. Ukuran data: setelah satu review, Console `localStorage.getItem('le-chess:reviews:v1').length`. **Catat angkanya** (dipakai di Tugas 8).
8. Header di lebar HP (390px): tidak meluap, target tap setinggi 44px.

Hentikan server dev setelah selesai.

- [ ] **Step 9: Commit**

```bash
git add src/shared/components/SiteHeader.tsx src/features/home src/routes src/routeTree.gen.ts src/features/game-review/hooks/useGameReview.ts src/features/game-review/components/ReviewWorkbench.tsx src/styles/theme.css
git commit -m "feat: halaman utama, header navigasi, rute /review, dan daftar game terakhir" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Verifikasi akhir dan koreksi spec

**Files:**
- Modify: `docs/superpowers/specs/2026-12-14-openings-home-design.md`

**Interfaces:**
- Consumes: ukuran nyata dari Tugas 1 (`eco.json`) dan Tugas 7 langkah 8 (localStorage).

- [ ] **Step 1: Jalankan semua pemeriksaan**

Run: `npm test && npm run typecheck && npm run build`
Expected: seluruh tes lulus (96 tes awal ditambah tes baru), tanpa galat tipe, build sukses.

- [ ] **Step 2: Koreksi spec sesuai keputusan plan dan ukuran nyata**

Di `docs/superpowers/specs/2026-12-14-openings-home-design.md`:

1. Bagian 4, blok kode `createEco`: hapus baris `findPositionByName(name: string): string | null` dan tambahkan kalimat setelah blok: "`findPositionByName` ditunda bersama tab 'Bukaan saya', satu-satunya pemakainya."
2. Bagian 7, butir "Kuota penuh": ganti dengan "Kuota penuh: entri tertua dibuang berulang sampai muat. Bila game itu sendirian pun tidak muat, game tidak disimpan dan penyimpanan tidak berubah; review tetap tampil tanpa galat yang mengganggu."
3. Bagian 6: tambahkan butir "Promosi di papan selalu menjadi ratu (data ECO tidak memuat promosi bawah). Daftar langkah diurut menurut SAN."
4. Bagian 10, butir 2 dan 3: ganti dengan hasil ukur: "`eco.json` ±1,2 MB mentah, ±141 KB gzip (7.983 posisi); dimuat sekali per sesi, tidak perlu dipisah." dan "Satu `ReviewResult` Opera Game ±<angka dari Tugas 7 langkah 8> karakter di localStorage; 10 game jauh di bawah batas ±5 MB." (isi `<angka …>` dengan angka yang dicatat).

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-14-openings-home-design.md
git commit -m "docs: koreksi spec bukaan dan beranda sesuai hasil implementasi" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```
