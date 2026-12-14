# Irisan Pertama le-chess: Review Game dengan Stockfish — Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pengguna menempel PGN, menekan Analisis, dan melihat papan, label tiap langkah, grafik evaluasi, akurasi, dan momen kunci, dihitung oleh Stockfish di perangkat sendiri.

**Architecture:** Irisan vertikal tanpa auth dan database. Logika klasifikasi berupa fungsi murni (`features/game-review/lib`), engine dibungkus di `shared/engine` di balik antarmuka `Engine`, `review.ts` menghubungkan keduanya, dan UI hanya merender hasilnya. Semua kode logika di plan ini sudah ditulis dan diuji (90 tes lulus, termasuk uji asap dengan Stockfish asli di Node) sebelum plan ditulis.

**Tech Stack:** TanStack Start (React, TypeScript, mode SPA), Vite, Tailwind CSS v4, shadcn/ui, chess.js 1.x, Chessground, paket npm `stockfish` (lite, single-thread, WASM), Vitest.

Spec sumber: `docs/superpowers/specs/2026-11-19-{architecture,game-analysis,data-model,openings}-design.md`. Plan ini mencakup spec **architecture** (bagian 2, 3A, 4, 13) dan **game-analysis** (bagian 2-9) untuk irisan pertama.

## Global Constraints

Berlaku untuk semua tugas (disalin dari spec).

- Stack: TanStack Start (React, TypeScript), mode SPA; Vite; `chess.js`; Chessground; Stockfish lite WASM, single-thread, di Web Worker; Tailwind CSS v4 dengan token tema lewat CSS variables; shadcn/ui; tema Brutalism.
- Tidak meniru nama, logo, atau tampilan chess.com.
- Arah dependensi satu arah: `routes` → `features` → `shared`. `shared` tidak mengimpor dari `features`; `features` tidak mengimpor dari `routes`. Impor lintas fitur hanya lewat `index.ts`.
- `routes/` tipis: hanya merakit fitur menjadi halaman.
- Logika murni dipisah di `lib/` tanpa dependensi React atau jaringan. Tes diletakkan berdampingan dengan kodenya (`classify.test.ts` di samping `classify.ts`).
- Penamaan: folder `kebab-case`, komponen `PascalCase.tsx`, modul lain `camelCase.ts`. Alias impor `@/` menunjuk ke `src/`.
- Semua ambang, koefisien, dan depth ada di satu berkas: `src/features/game-review/lib/config.ts`. Kalibrasi tidak boleh mengubah logika.
- Engine: `Threads=1`; `Hash` 16 MB di perangkat sentuh, 32 MB di desktop. Depth bawaan 14 di desktop, 12 di perangkat sentuh. Satu analisis pada satu waktu.
- Analisis hanya atas permintaan pengguna (tombol Analisis). Analisis yang dibatalkan atau gagal tidak menyimpan hasil parsial. Analisis dijeda saat tab tersembunyi.
- PGN dianggap tidak tepercaya: dibatasi 50.000 karakter dan 600 ply, diparse oleh `chess.js`. Teks dari PGN dirender lewat React (di-escape); tidak memakai `dangerouslySetInnerHTML`.
- Label langkah tidak boleh bergantung pada warna saja: tiap label punya simbol dan nama. Kontras teks minimal WCAG AA. Target sentuh minimal 44px. Fokus keyboard selalu terlihat. Hormati `prefers-reduced-motion`.
- Tema: satu bahasa visual "tombol fisik" ala Duolingo untuk **semua** elemen: warna datar, border tinta 3px, sudut membulat (`--radius-ui` 16px untuk permukaan dan tombol, `--radius-sm` 12px untuk kontrol kecil, `--radius-xs` 8px untuk label), dan lip hitam keras tanpa blur di bawah (`--lip` 5px, `--lip-sm` 3px, `--lip-xs` 2px). Elemen yang bisa ditekan (Button, tombol langkah) turun setinggi lip-nya saat ditekan (`--press-ms` 75ms); elemen statis tidak bergerak. Semua nilai tema hanya didefinisikan di `src/styles/theme.css`.
- Label Brilliant, Great, dan Miss adalah heuristik. Lebih baik jarang memberi Brilliant dan Great daripada sering salah.
- Komentar dan teks UI dalam Bahasa Indonesia, sesuai spec.
- Commit message diakhiri baris `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (contoh perintah di bawah memakai `-m` kedua untuk itu).

## Keputusan di plan ini (menyimpang atau melengkapi spec)

1. **Tanpa auth dan database.** Game datang dari PGN tempelan; hasil hanya di memori halaman. Akses data (Supabase) menyusul sebagai plan terpisah. `features/game-review` tidak menyentuh penyimpanan, jadi tidak ada yang perlu dibongkar nanti.
2. **Registri engine (spec game-analysis 2.1) ditunda** sampai ada engine kedua. v1 hanya Stockfish, jadi `createBrowserEngine()` langsung membuat Stockfish. Antarmuka `Engine` tetap menjadi satu-satunya titik sambung.
3. **Label Book belum aktif.** `reviewGame` menerima `isBook?: (epd) => boolean` (bawaan: selalu `false`). Fitur `openings` akan mengisinya lewat `openings/index.ts`.
4. **Deteksi pengorbanan memakai selisih material** (milik pemain dikurangi milik lawan), bukan material pemain saja. Alasannya: spec meminta "pertukaran seimbang" tidak dihitung sebagai pengorbanan, dan itu hanya mungkin dengan selisih. Spec bagian 5 sudah disesuaikan.
5. **Ditunda dari spec:** pilihan depth disimpan di `localStorage`, bottom sheet di HP (panel sekarang ditumpuk di bawah papan), Zod untuk `AnalyzedMove` (baru diperlukan saat membaca dari database), lint batas impor (`eslint-plugin-boundaries`), font self-hosted (sementara font sistem), PWA dan CSP. Tidak ada yang di atas dibutuhkan untuk irisan ini.
6. **Leitner (`repertoire`) tidak ada di plan ini.** Tidak dibutuhkan irisan review.
7. **Bahasa visual Duolingo untuk semua elemen.** Spec 3A semula menulis sudut tajam dan bayangan offset. Atas permintaan, seluruh antarmuka (tombol, panel, papan, grafik, daftar, tabel, input, label, bar progres) memakai satu bahasa: sudut membulat, border tinta tebal, dan lip hitam keras di bawah. Tombol dan tombol langkah beranimasi tekan; elemen lain statis. Semua nilainya adalah token di `theme.css`. Spec 3A sudah disesuaikan.
8. **Keputusan lisensi yang terbuka: Chessground adalah GPL-3.0-or-later** dan masuk ke bundel aplikasi. Stockfish juga GPL-3.0 tetapi berjalan sebagai worker terpisah. Bila aplikasi tidak mau berlisensi GPL, ganti Chessground dengan `react-chessboard` (MIT). Hanya `src/shared/components/board/Board.tsx` yang perlu diganti. Plan ini memakai Chessground sesuai spec; putuskan sebelum rilis publik.

## Catatan eksekusi (2026-12-14)

Plan ini sudah dijalankan inline oleh agen **tanpa commit** (atas permintaan). Langkah `git init` dan `git commit` tetap tertulis sebagai panduan; lewati bila tidak perlu. Status:

| Tugas | Status |
|---|---|
| 1-10 | Selesai. 90 tes lulus, `npm run typecheck` dan `npm run build` bersih. |
| 11 | Selesai dan diverifikasi di Chrome desktop (analisis penuh, navigasi keyboard, PGN rusak, batal dan ulang, lebar HP di jendela sempit). |
| 12 | **Sebagian.** Pengukuran desktop selesai (hasil di `docs/superpowers/notes/2026-12-game-review-calibration.md`). Pengukuran di HP nyata dan kalibrasi dengan game chess.com Anda belum dilakukan. |

Penyimpangan dari versi awal plan yang ditemukan saat eksekusi (sudah tercermin di tugas di bawah):
- Scaffold memakai `@tanstack/cli create` (paket `create-start` sudah deprecated); mode SPA lewat `tanstackStart({ spa: { enabled: true } })`.
- `npx shadcn@latest init` bersifat interaktif dan, dengan jawaban bawaan, menghasilkan konfigurasi bergaya Next. `components.json` ditulis tangan, dan berkas Button hasil CLI memiliki impor `from "cn"` yang salah, jadi Button ditulis ulang penuh (Tugas 2).
- `theme.css` dimuat lewat `@import` di `src/styles.css`, bukan tautan terpisah di `__root.tsx`, agar `@theme inline` diproses Tailwind dalam satu stylesheet.
- `npm install <paket>` tidak memicu `postinstall`, jadi `npm run copy-engine` dijalankan manual sekali.
- Tailwind v4 memakai properti CSS `translate` (bukan `transform`) untuk kelas `translate-*`; transisi tombol harus mendaftarkan `translate`.
- `.board-frame` diberi `overflow: hidden` karena label koordinat Chessground melewati tepi 1px.
- Depth dibatasi 12-30 lewat `clampDepth` di `config.ts` (temuan: pada depth 10, `Bxd7+` salah berlabel Blunder). Tes: `config.test.ts` (6 tes, total 96).
- Daftar langkah menggulir otomatis ke langkah aktif, dan bar progres memakai warna tema.
- Gaya Duolingo diterapkan ke semua elemen, bukan hanya tombol (lihat keputusan 7). Tabel ringkasan dibungkus `.card` agar bisa membulat, dan token tombol `--radius-btn` (nama lama) diganti menjadi `--radius-ui` karena kini dipakai bersama.

## Struktur berkas

| Berkas | Tanggung jawab |
|---|---|
| `src/shared/types/chess.ts` | Tipe domain: `MoveLabel`, `MoveEval`, `PositionEval`, `AnalyzedMove`, `Color` |
| `src/features/game-review/lib/config.ts` | Semua parameter yang bisa disetel |
| `src/features/game-review/lib/classify.ts` | win%, loss, label dasar, akurasi (murni) |
| `src/features/game-review/lib/sacrifice.ts` | Deteksi pengorbanan material (murni, memakai chess.js) |
| `src/features/game-review/lib/classifyGame.ts` | Label seluruh game: Book, Brilliant, Great, Miss, akurasi |
| `src/features/game-review/lib/review.ts` | PGN → posisi → engine → `classifyGame` |
| `src/features/game-review/lib/labelMeta.ts` | Simbol, nama, hitungan label, momen kunci, format eval |
| `src/features/game-review/lib/sample.ts` | PGN contoh (Opera Game) |
| `src/shared/engine/engine.ts` | Antarmuka `Engine`, `EngineError`, `abortError` |
| `src/shared/engine/uci.ts` | Parser baris `info` dan normalisasi sudut pandang |
| `src/shared/engine/stockfish.ts` | Pembungkus Worker Stockfish: antrean, batal, timeout |
| `src/shared/engine/browser.ts` | Membuat Worker asli dari `/engine/engine.json` |
| `src/shared/lib/visibility.ts` | `whenVisible()` untuk menjeda saat tab tersembunyi |
| `src/features/game-review/hooks/useGameReview.ts` | State analisis untuk UI |
| `src/shared/components/board/Board.tsx` | Papan Chessground (hanya-lihat) |
| `src/features/game-review/components/*.tsx` | `ReviewWorkbench`, `MoveList`, `EvalGraph`, `Summary`, `LabelBadge` |
| `src/features/game-review/index.ts` | API publik fitur |
| `src/routes/index.tsx` | Merakit `ReviewWorkbench` menjadi halaman |
| `src/styles/theme.css` | Token tema brutalism dan gaya halaman (satu-satunya tempat nilai tema) |
| `src/styles.css` | CSS global bawaan template; hanya menambah `@import "./styles/theme.css"` |
| `src/shared/lib/utils.ts` | `cn()` untuk menggabungkan kelas (dipakai komponen shadcn) |
| `src/shared/components/ui/button.tsx` | Tombol bergaya Duolingo: bantalan, lip hitam, animasi tekan |
| `components.json` | Konfigurasi shadcn/ui (alias ke `src/shared/...`) |
| `scripts/copy-engine.mjs` | Menyalin Stockfish dari `node_modules` ke `public/engine/` |
| `vitest.config.ts` | Konfigurasi tes (alias `@`) |

---

### Task 1: Repo, scaffold, dan tooling

**Files:**
- Create: seluruh scaffold TanStack Start, `vitest.config.ts`, `scripts/copy-engine.mjs`
- Modify: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`

**Interfaces:**
- Produces: perintah `npm test`, `npm run typecheck`, `npm run copy-engine`, `npm run dev`, `npm run build`; alias `@/` → `src/`; berkas statis `public/engine/{stockfish-*-lite-single.js,.wasm,engine.json,COPYING.txt}`.

Catatan: scaffold bergantung pada versi TanStack Start yang terpasang (spec arsitektur bagian 12, risiko 1 dan 6). Template saat plan ini dijalankan: `@tanstack/react-start` 1.170, Vite 8, TypeScript 6, Tailwind 4, dengan `tsconfig` ketat (`noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `noUncheckedSideEffectImports`). Tugas ini diakhiri dengan pemeriksaan yang harus lulus, bukan dengan struktur berkas yang pasti.

- [ ] **Step 1: Inisialisasi git dan komit dokumen yang sudah ada** (lewati bila tidak memakai git)

```bash
cd /Users/ramapdp/Project/Personal/le-chess
git init -b main
git add docs
git commit -m "docs: spec desain v1 dan plan irisan pertama" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 2: Buat scaffold di folder sementara**

`npm create @tanstack/start@latest` sudah deprecated; pakai CLI baru dengan flag non-interaktif (daftar flag: `npx -y @tanstack/cli create --help`):

```bash
cd /Users/ramapdp/Project/Personal
npx -y @tanstack/cli create le-chess-scaffold --framework React -y --no-examples --no-git --no-install --no-toolchain --no-intent
```

Expected: `Your TanStack app is ready in 'le-chess-scaffold'.`

- [ ] **Step 3: Pindahkan scaffold ke repo**

```bash
cd /Users/ramapdp/Project/Personal
rsync -a --exclude node_modules --exclude .git le-chess-scaffold/ le-chess/
rm -rf le-chess-scaffold
cd le-chess
sed -i '' 's/"name": "le-chess-scaffold"/"name": "le-chess"/' package.json
npm install
```

Expected: `npm install` selesai tanpa error.

- [ ] **Step 4: Aktifkan mode SPA**

Opsi `spa` ada di skema plugin (cek: `grep -n "spa" node_modules/@tanstack/start-plugin-core/dist/esm/schema.d.ts`). Di `vite.config.ts` ubah `tanstackStart()` menjadi:

```ts
tanstackStart({ spa: { enabled: true } })
```

Nama opsi bisa berbeda di versi lain; bila `npm run build` di Step 9 tidak menghasilkan `dist/client/_shell.html`, baca panduan https://tanstack.com/start/latest/docs/framework/react/guide/spa-mode.

- [ ] **Step 5: Pasang dependensi**

```bash
npm i chess.js chessground stockfish class-variance-authority radix-ui clsx tailwind-merge
npm i -D vitest
```

(`@types/node` sudah ada di template.)

- [ ] **Step 6: Alias dan tipe**

Template sudah memuat alias `@/*` → `./src/*` di `tsconfig.json` dan `resolve: { tsconfigPaths: true }` di `vite.config.ts`; tidak ada yang perlu ditambah untuk alias. Tambahkan hanya `node` ke `types` (dibutuhkan uji asap):

```json
"types": ["vite/client", "node"]
```

Jangan menambah `baseUrl` (TypeScript terbaru menolaknya).

- [ ] **Step 7: Konfigurasi Vitest**

Buat `vitest.config.ts` (berkas terpisah dari `vite.config.ts` supaya plugin Start tidak ikut dimuat saat tes):

```ts
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/**/*.test.ts'], testTimeout: 30_000 },
})
```

- [ ] **Step 8: Skrip penyalin engine**

Buat `scripts/copy-engine.mjs`:

```js
// Menyalin Stockfish lite single-thread dari node_modules ke public/engine/ (berkas statis, tidak dikomit).
// Nama berkas Stockfish memuat nomor versi, jadi nama sebenarnya ditulis ke engine.json.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const pkg = join('node_modules', 'stockfish')
const bin = join(pkg, 'bin')
const out = join('public', 'engine')

function fail(msg) {
  console.error(`copy-engine: ${msg}`)
  process.exit(1)
}

if (!existsSync(bin)) fail('paket "stockfish" belum terpasang. Jalankan: npm install')
const js = readdirSync(bin).filter((f) => /^stockfish-.*-lite-single\.js$/.test(f))
if (js.length !== 1) fail(`butuh tepat satu berkas *-lite-single.js di ${bin}, ditemukan: ${js.join(', ') || 'tidak ada'}`)
const wasm = js[0].replace(/\.js$/, '.wasm')
if (!existsSync(join(bin, wasm))) fail(`${wasm} tidak ada di ${bin}`)

mkdirSync(out, { recursive: true })
for (const f of [js[0], wasm]) cpSync(join(bin, f), join(out, f))
cpSync(join(pkg, 'Copying.txt'), join(out, 'COPYING.txt')) // teks lisensi GPL-3.0 ikut didistribusikan
writeFileSync(join(out, 'engine.json'), JSON.stringify({ js: js[0] }) + '\n')
console.log(`copy-engine: ${js[0]} -> ${out}/`)
```

Tambahkan ke `package.json` bagian `"scripts"` (pertahankan skrip bawaan template):

```json
"test": "vitest run",
"typecheck": "tsc --noEmit",
"copy-engine": "node scripts/copy-engine.mjs",
"postinstall": "node scripts/copy-engine.mjs"
```

Tambahkan ke `.gitignore`:

```
public/engine/
```

- [ ] **Step 9: Jalankan dan verifikasi**

`npm install <paket>` tidak memicu `postinstall`, jadi salin engine manual. `routeTree.gen.ts` baru dibuat oleh build pertama, jadi **build dulu, baru typecheck**.

```bash
npm run copy-engine
cat public/engine/engine.json
npm run build
npm run typecheck
```

Expected:
- `copy-engine: stockfish-19-lite-single.js -> public/engine/` (nomor versi bisa berbeda)
- `engine.json` berisi `{"js":"stockfish-19-lite-single.js"}`
- `build` diakhiri `[prerender] Prerendered 1 pages` dan `dist/client/_shell.html` ada
- `typecheck` tanpa error. (Sebelum build pertama, `typecheck` mengeluh `Cannot find module './routeTree.gen'`; itu wajar.)

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore: scaffold TanStack Start (SPA), vitest, dan skrip salin engine" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Tema brutalism dan komponen Button

**Files:**
- Create: `src/styles/theme.css`, `src/shared/lib/utils.ts`, `src/shared/components/ui/button.tsx`, `components.json`
- Modify: `src/styles.css`, `src/routes/index.tsx` (sementara)

**Interfaces:**
- Produces:
  - `cn(...inputs: ClassValue[]): string` dari `@/shared/lib/utils`
  - `Button` dan `buttonVariants` dari `@/shared/components/ui/button`; prop `variant`: `'default' | 'outline' | 'secondary' | 'destructive'`, `size`: `'default' | 'sm' | 'lg' | 'icon'`, `asChild`, dan semua prop `<button>`
  - token bentuk di `theme.css`: `--radius-ui` (16px), `--radius-sm` (12px), `--radius-xs` (8px), `--lip` (5px), `--lip-sm` (3px), `--lip-xs` (2px), `--press-ms` (75ms)
  - kelas CSS yang dipakai Tugas 11: `.page`, `.panel`, `.row`, `.review`, `.board-frame`, `.board`, `.move-list`, `.move-btn`, `.eval-graph`, `.summary`, `.moments`, `.label`, `.label-<nama label>`, `.mono`, `.now`, `.error`

Gaya: bantalan tebal ala Duolingo dalam bahasa brutalism, berlaku untuk semua elemen (bukan hanya tombol). Badan berwarna datar dengan border tinta 3px dan sudut 16px; di bawahnya ada **lip hitam keras** (`box-shadow: 0 5px 0 0`, tanpa blur). Saat ditekan, badan turun setinggi lip dan lip menghilang, seolah tombol menempel ke papan; saat dilepas, kembali. Tombol nonaktif tampil sudah "tertekan": rata, tanpa lip, buram.

- [ ] **Step 1: Buat `src/styles/theme.css`**

```css
/*
 * Satu-satunya tempat nilai tema (warna, border, radius, lip, font) didefinisikan.
 *
 * Brutalism ala Duolingo, satu bahasa untuk semua elemen: warna datar berkontras tinggi,
 * border tinta tebal, sudut membulat, dan "lip" hitam keras di bawah (tanpa blur) sehingga
 * tiap elemen tampak duduk di atas halaman seperti tombol fisik.
 *  - Permukaan (panel, papan, grafik, daftar): radius-ui + lip.
 *  - Kontrol kecil (input, tombol langkah): radius-sm + lip-sm.
 *  - Penanda (label langkah, bar progres): radius-xs / pil + lip-xs.
 *  - Elemen yang bisa ditekan (Button, tombol langkah) turun setinggi lip-nya saat ditekan.
 */
:root {
  --color-paper: #fffbf0;
  --color-ink: #111111;
  --color-accent: #ffd60a;
  --color-accent-2: #ff4d6d;

  --border-w: 3px;
  --radius-ui: 16px;
  --radius-sm: 12px;
  --radius-xs: 8px;
  --radius: var(--radius-ui);
  --lip: 5px;
  --lip-sm: 3px;
  --lip-xs: 2px;
  --press-ms: 75ms;

  --font-body: system-ui, -apple-system, 'Segoe UI', sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  /* Token shadcn/ui dipetakan ke token di atas. */
  --background: var(--color-paper);
  --foreground: var(--color-ink);
  --primary: var(--color-accent);
  --primary-foreground: var(--color-ink);
  --border: var(--color-ink);
  --input: var(--color-ink);
  --ring: var(--color-accent-2);
  --muted: #e5e7eb;
  --secondary: #e5e7eb;
  --secondary-foreground: var(--color-ink);
  --destructive: var(--color-accent-2);
}

/* Memetakan token ke utilitas Tailwind (bg-primary, border-border, rounded-md, dst.). */
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-md: var(--radius-sm);
  --radius-lg: var(--radius-ui);
}

body {
  background: var(--color-paper);
  color: var(--color-ink);
  font-family: var(--font-body);
}

.mono { font-family: var(--font-mono); }

/* Fokus keyboard selalu terlihat. */
:focus-visible { outline: 4px solid var(--color-accent-2); outline-offset: 2px; }

button, input, select { min-height: 44px; } /* target sentuh >= 44px */

.page { max-width: 1100px; margin: 0 auto; padding: 1rem 1rem 1.5rem; display: grid; gap: 1.25rem; }
.page h1 { font-size: 2.25rem; font-weight: 900; text-transform: uppercase; letter-spacing: -0.02em; }
.page h3 { font-weight: 900; font-size: 1rem; }

/* ---------- Permukaan: radius-ui + lip ---------- */
.panel, .card, .board-frame, .move-list, .eval-graph {
  border: var(--border-w) solid var(--color-ink);
  border-radius: var(--radius-ui);
  box-shadow: 0 var(--lip) 0 0 var(--color-ink);
}
.panel { display: grid; gap: 0.9rem; padding: 1rem; background: #fff; }
.card { background: #fff; overflow: hidden; }
.panel label { font-weight: 800; font-size: 0.85rem; }

/* ---------- Kontrol kecil: radius-sm + lip-sm ---------- */
.panel textarea, .panel input {
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-sm);
  box-shadow: 0 var(--lip-sm) 0 0 var(--color-ink);
  padding: 0.5rem 0.75rem; font-family: var(--font-mono); background: var(--color-paper); width: 100%;
}
.panel input[type='number'] { width: 6rem; }
.row { display: flex; flex-wrap: wrap; gap: 0.9rem 0.75rem; align-items: center; }
.error {
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-sm);
  box-shadow: 0 var(--lip-sm) 0 0 var(--color-ink);
  background: var(--color-accent-2); padding: 0.5rem 0.75rem; font-weight: 700;
}

/* Bar progres berbentuk pil. */
progress {
  appearance: none; width: 12rem; height: 1.25rem; overflow: hidden;
  border: var(--border-w) solid var(--color-ink); border-radius: 999px;
  box-shadow: 0 var(--lip-xs) 0 0 var(--color-ink); background: #fff;
}
progress::-webkit-progress-bar { background: #fff; }
progress::-webkit-progress-value { background: var(--color-ink); border-radius: 999px; }
progress::-moz-progress-bar { background: var(--color-ink); border-radius: 999px; }

/* ---------- Tata letak review: papan di atas pada layar sempit, berdampingan pada layar lebar ---------- */
.review { display: grid; gap: 1.25rem; }
@media (min-width: 900px) { .review { grid-template-columns: minmax(0, 560px) 1fr; align-items: start; } }
.board-col, .side-col { display: grid; gap: 1rem; min-width: 0; }
.board-frame { width: min(100%, 560px); overflow: hidden; }
.board { width: 100%; aspect-ratio: 1 / 1; }
.now { font-weight: 700; display: flex; gap: 0.5rem; align-items: center; }
.eval-graph { width: 100%; height: 96px; display: block; overflow: hidden; cursor: pointer; }

.move-list {
  list-style: none; display: grid; gap: 0.5rem; max-height: 22rem; overflow: auto;
  padding: 0.6rem; background: #fff;
}
.move-list li { display: grid; grid-template-columns: 3.5ch 1fr 1fr; gap: 0.5rem; align-items: center; }
.move-num { font-family: var(--font-mono); font-weight: 700; }

/* Tombol langkah: bisa ditekan, jadi ikut turun setinggi lip saat ditekan (sama seperti Button). */
.move-btn {
  display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding: 0 0.6rem;
  border: var(--border-w) solid var(--color-ink); border-radius: var(--radius-sm);
  box-shadow: 0 var(--lip-sm) 0 0 var(--color-ink); background: var(--color-paper); cursor: pointer;
  transition: translate var(--press-ms) ease-out, box-shadow var(--press-ms) ease-out, filter var(--press-ms) ease-out;
}
.move-btn:hover { filter: brightness(1.05); }
.move-btn:active { translate: 0 var(--lip-sm); box-shadow: 0 0 0 0 var(--color-ink); filter: none; }
.move-btn[aria-current='true'] { background: var(--color-accent); font-weight: 800; }

.summary { display: grid; gap: 0.9rem; }
/* Garis tabel bagian luar disembunyikan oleh tepi kartu (overflow: hidden). */
.summary table { width: calc(100% + 4px); margin: -2px; border-collapse: collapse; }
.summary th, .summary td { border: 2px solid var(--color-ink); padding: 0.3rem 0.6rem; text-align: left; }
.moments { list-style: none; padding: 0 0 var(--lip-sm); display: flex; flex-wrap: wrap; gap: 0.6rem; }

/* Label langkah: simbol + warna. Teks selalu hitam (kontras diverifikasi di tugas kalibrasi). */
.label {
  display: inline-grid; place-items: center; min-width: 1.9rem; height: 1.6rem; padding: 0 0.25rem;
  border: 2px solid var(--color-ink); border-radius: var(--radius-xs);
  box-shadow: 0 var(--lip-xs) 0 0 var(--color-ink);
  font-family: var(--font-mono); font-weight: 800; color: var(--color-ink);
}
.label-brilliant { background: #2dd4bf; }
.label-great { background: #60a5fa; }
.label-best { background: #4ade80; }
.label-excellent { background: #bbf7d0; }
.label-good { background: #e5e7eb; }
.label-book { background: #d6c7a1; }
.label-inaccuracy { background: #fde047; }
.label-mistake { background: #fb923c; }
.label-miss { background: #f9a8d4; }
.label-blunder { background: #f87171; }

@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
```

- [ ] **Step 2: Muat tema dari CSS global template**

Di `src/styles.css`, tepat setelah `@import "tailwindcss";`, tambahkan satu baris:

```css
@import "./styles/theme.css";
```

Dengan begitu `@theme inline` di `theme.css` diproses Tailwind dalam stylesheet yang sama. Tidak perlu mengubah `__root.tsx`.

- [ ] **Step 3: Konfigurasi shadcn/ui**

`npx shadcn@latest init` bersifat interaktif; dengan jawaban bawaan ia menulis konfigurasi bergaya Next (`rsc: true`, `app/globals.css`) lalu gagal memperbarui CSS. Lewati `init` dan tulis `components.json` sendiri (alias mengikuti struktur repo, spec bagian 13):

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "radix-nova",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/styles.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "aliases": {
    "components": "@/shared/components",
    "ui": "@/shared/components/ui",
    "utils": "@/shared/lib/utils",
    "lib": "@/shared/lib",
    "hooks": "@/shared/hooks"
  },
  "iconLibrary": "lucide",
  "rtl": false,
  "menuColor": "default",
  "menuAccent": "subtle",
  "registries": {}
}
```

- [ ] **Step 4: Utilitas `cn`**

`src/shared/lib/utils.ts`:

```ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

- [ ] **Step 5: Tambah Button lewat CLI, lalu timpa dengan versi bergaya**

```bash
npx -y shadcn@latest add button -y -o
```

Ini memverifikasi bahwa CLI shadcn bekerja dengan `components.json` di atas (spec arsitektur, risiko 6) dan membuat `src/shared/components/ui/button.tsx`. Berkas hasil CLI memuat impor `from "cn"` yang salah dan gaya bawaan shadcn, jadi **timpa seluruh isinya** dengan:

```tsx
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/shared/lib/utils"

/*
 * Tombol brutalism ala Duolingo: bantalan tebal, sudut membulat, border tinta,
 * dan lip hitam keras di bawah (tanpa blur). Saat ditekan, badan tombol turun
 * setinggi lip dan lip menghilang, seolah tombol fisik yang menempel ke papan.
 * Nilai bentuk (--radius-ui, --lip, --press-ms) ada di src/styles/theme.css.
 */
const buttonVariants = cva(
  [
    "group/button relative inline-flex shrink-0 items-center justify-center gap-1.5",
    "rounded-[var(--radius-ui)] border-[3px] border-[var(--color-ink)]",
    "text-sm font-extrabold uppercase tracking-wide whitespace-nowrap select-none outline-none",
    "shadow-[0_var(--lip)_0_0_var(--color-ink)]",
    "transition-[translate,box-shadow,filter] duration-[var(--press-ms)] ease-out", // Tailwind v4 memakai properti `translate`, bukan `transform`
    "hover:brightness-105",
    "active:translate-y-[var(--lip)] active:shadow-[0_0_0_0_var(--color-ink)] active:brightness-100",
    "disabled:pointer-events-none disabled:translate-y-[var(--lip)] disabled:opacity-50 disabled:shadow-[0_0_0_0_var(--color-ink)]",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        outline: "bg-background text-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-destructive text-foreground",
      },
      size: {
        default: "h-11 px-4",
        sm: "h-11 px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
```

Catatan penting: Tailwind v4 mengimplementasikan `translate-*` dengan properti CSS `translate`, bukan `transform`. Karena itu transisinya `transition-[translate,box-shadow,filter]`; bila ditulis `transform`, tombol akan melompat tanpa animasi.

- [ ] **Step 6: Periksa visual dan animasi tekan**

Ganti isi `src/routes/index.tsx` sementara dengan:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { Button } from '@/shared/components/ui/button'

export const Route = createFileRoute('/')({
  component: () => (
    <main className="page">
      <h1>le-chess</h1>
      <div className="row">
        <Button>Utama</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="secondary">Sekunder</Button>
        <Button variant="destructive">Hapus</Button>
        <Button disabled>Nonaktif</Button>
      </div>
    </main>
  ),
})
```

Run: `npm run dev`, buka halaman. Periksa satu per satu:
1. Tombol berbentuk bantalan membulat dengan border hitam tebal dan lip hitam di bawah; teks huruf kapital tebal. Tombol utama kuning, outline krem.
2. **Tahan klik** pada tombol (jangan dilepas): badan turun sekitar 5px dan lip hilang. Lepas: tombol naik kembali. Geraknya cepat (sekitar 75 ms) dan tidak terasa lambat.
3. Tombol **Nonaktif** tampil rata (tanpa lip) dan buram; menahan klik tidak mengubah apa-apa.
4. Tab ke tombol: outline merah muda tebal terlihat (fokus keyboard). Spasi pada tombol terfokus memicu animasi tekan yang sama.
5. Tinggi tombol 44px (`h-11`) atau lebih.
6. Aktifkan "Reduce motion" di sistem operasi: tombol tidak beranimasi (aturan `prefers-reduced-motion` di `theme.css`), tetapi tetap berpindah posisi saat ditekan.

Bila Anda ingin memeriksa lewat konsol, panggilan berikut harus menunjukkan `translate` sebagai properti transisi:

```js
getComputedStyle(document.querySelector('button')).transitionProperty // "translate, box-shadow, filter"
```

- [ ] **Step 7: Typecheck dan commit**

```bash
npm run typecheck
git add -A
git commit -m "feat: tema brutalism dan tombol bergaya Duolingo" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Tipe, konfigurasi, dan matematika klasifikasi

**Files:**
- Create: `src/shared/types/chess.ts`, `src/features/game-review/lib/config.ts`, `src/features/game-review/lib/classify.ts`
- Test: `src/features/game-review/lib/classify.test.ts`, `src/features/game-review/lib/config.test.ts`

**Interfaces:**
- Produces:
  - `type Color = 'w' | 'b'`; `type MoveLabel`; `type MoveEval = { cp: number } | { mate: number }` (sudut pandang putih); `type PositionEval = { fen: string; lines: { eval: MoveEval; pv: string[] }[] }`; `type AnalyzedMove = { ply; san; uci; eval; best; label }`
  - `CONFIG`, `defaultDepth(isTouch: boolean): number`
  - `winPct(e: MoveEval): number`, `moverWin(e, color): number`, `moveLoss(before, after, color): number`, `baseLabel(loss: number, isBest: boolean): MoveLabel`, `moveAccuracy(loss): number`, `playerAccuracy(accs: number[]): number | null`

- [ ] **Step 1: Buat tipe dan konfigurasi**

`src/shared/types/chess.ts`:

```ts
export type Color = 'w' | 'b'

export type MoveLabel =
  | 'brilliant' | 'great' | 'best' | 'excellent' | 'good'
  | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder'

/** Selalu dari sudut pandang PUTIH. mate > 0: putih memberi mat. mate < 0: hitam memberi mat. */
export type MoveEval = { cp: number } | { mate: number }

export type PositionEval = {
  fen: string
  /** lines[0] = terbaik. pv dalam UCI. */
  lines: { eval: MoveEval; pv: string[] }[]
}

export type AnalyzedMove = {
  ply: number
  san: string
  uci: string
  /** Evaluasi setelah langkah dimainkan (sudut pandang putih). */
  eval: MoveEval
  /** Langkah terbaik engine dari posisi sebelum langkah (UCI). */
  best: string
  label: MoveLabel
}
```

`src/features/game-review/lib/config.ts`:

```ts
/** Semua parameter yang bisa disetel. Kalibrasi hanya boleh mengubah berkas ini, bukan logika. */
export const CONFIG = {
  winPctK: 0.00368208,
  thresholds: { excellent: 2, good: 5, inaccuracy: 10, mistake: 20 },
  accuracy: { a: 103.1668, b: 0.04354, c: 3.1669, harmonicFloor: 1 },
  great: { minGap: 15 },
  brilliant: { maxWinBefore: 90, minWinAfter: 45, minMaterialDeficit: 3 },
  miss: { minWinBefore: 65 },
  sacrificeMaxPly: 6,
  maxPly: 600,
  // min 12: pada depth 10 Bxd7+ (Opera Game) salah berlabel Blunder; lihat catatan kalibrasi.
  depth: { desktop: 14, touch: 12, min: 12, max: 30 },
} as const

export function defaultDepth(isTouch: boolean): number {
  return isTouch ? CONFIG.depth.touch : CONFIG.depth.desktop
}

/** Membatasi depth ke rentang yang aman untuk label; nilai bukan angka jatuh ke batas bawah. */
export function clampDepth(d: number): number {
  const { min, max } = CONFIG.depth
  return Number.isFinite(d) ? Math.min(max, Math.max(min, Math.round(d))) : min
}
```

- [ ] **Step 2: Tulis tes yang gagal**

`src/features/game-review/lib/classify.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { baseLabel, moveAccuracy, moveLoss, moverWin, playerAccuracy, winPct } from './classify'

describe('winPct', () => {
  it('cp 0 = 50', () => expect(winPct({ cp: 0 })).toBeCloseTo(50, 5))
  it('cp 100 ≈ 59.1', () => expect(winPct({ cp: 100 })).toBeCloseTo(59.1, 1))
  it('cp besar mendekati 100', () => expect(winPct({ cp: 3000 })).toBeGreaterThan(99.9))
  it('simetris', () => {
    expect(winPct({ cp: 250 }) + winPct({ cp: -250 })).toBeCloseTo(100, 8)
  })
  it('mate memberi 100 atau 0', () => {
    expect(winPct({ mate: 3 })).toBe(100)
    expect(winPct({ mate: -2 })).toBe(0)
  })
})

describe('moverWin / moveLoss', () => {
  it('hitam memakai 100 - win putih', () => {
    expect(moverWin({ cp: 100 }, 'b')).toBeCloseTo(40.9, 1)
  })
  it('perspektif putih dan hitam memberi loss sama', () => {
    const w = moveLoss({ cp: 0 }, { cp: -150 }, 'w')
    const b = moveLoss({ cp: 0 }, { cp: 150 }, 'b')
    expect(w).toBeCloseTo(b, 8)
    expect(w).toBeGreaterThan(10)
  })
  it('loss tidak pernah negatif', () => {
    expect(moveLoss({ cp: 0 }, { cp: 200 }, 'w')).toBe(0)
  })
  it('dari menang ke kalah (mate ke mate) = loss besar', () => {
    expect(moveLoss({ mate: 3 }, { mate: -2 }, 'w')).toBe(100)
  })
})

describe('baseLabel', () => {
  it('best menang atas loss', () => expect(baseLabel(50, true)).toBe('best'))
  it.each([
    [0, 'excellent'], [2, 'excellent'], [2.01, 'good'], [5, 'good'],
    [5.01, 'inaccuracy'], [10, 'inaccuracy'], [10.01, 'mistake'],
    [20, 'mistake'], [20.01, 'blunder'],
  ])('loss %s -> %s', (loss, label) => expect(baseLabel(loss, false)).toBe(label))
})

describe('akurasi', () => {
  it('loss 0 ≈ 100', () => expect(moveAccuracy(0)).toBeCloseTo(99.9999, 2))
  it('turun monoton', () => {
    expect(moveAccuracy(5)).toBeLessThan(moveAccuracy(1))
    expect(moveAccuracy(30)).toBeLessThan(moveAccuracy(5))
  })
  it('tidak negatif', () => expect(moveAccuracy(100)).toBe(0))
  it('kosong = null', () => expect(playerAccuracy([])).toBeNull())
  it('semua sempurna = 100', () => expect(playerAccuracy([100, 100, 100])).toBe(100))
  it('outlier menurunkan skor lebih dari rata-rata aritmetika', () => {
    const accs = [100, 100, 100, 100, 5]
    const arith = accs.reduce((s, x) => s + x, 0) / accs.length
    expect(playerAccuracy(accs)!).toBeLessThan(arith)
  })
})
```

`src/features/game-review/lib/config.test.ts` (batas depth; `clampDepth` sudah ada di `config.ts` di atas, jadi tes ini langsung lulus):

```ts
import { describe, expect, it } from 'vitest'
import { clampDepth, defaultDepth, CONFIG } from './config'

describe('clampDepth', () => {
  it('menaikkan depth rendah ke minimum', () => expect(clampDepth(10)).toBe(CONFIG.depth.min))
  it('memotong depth tinggi ke maksimum', () => expect(clampDepth(99)).toBe(CONFIG.depth.max))
  it('membiarkan nilai di dalam rentang', () => expect(clampDepth(14)).toBe(14))
  it('membulatkan pecahan', () => expect(clampDepth(13.6)).toBe(14))
  it('NaN jatuh ke minimum', () => expect(clampDepth(NaN)).toBe(CONFIG.depth.min))
  it('depth bawaan selalu lolos clamp', () => {
    expect(clampDepth(defaultDepth(true))).toBe(defaultDepth(true))
    expect(clampDepth(defaultDepth(false))).toBe(defaultDepth(false))
  })
})
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/classify.test.ts`
Expected: FAIL, modul `./classify` tidak ditemukan.

- [ ] **Step 4: Implementasi**

`src/features/game-review/lib/classify.ts`:

```ts
import type { Color, MoveEval, MoveLabel } from '@/shared/types/chess'
import { CONFIG } from './config'

/** Peluang menang putih (0-100). mate: hanya tandanya yang dipakai (mate 0 dianggap hitam menang). */
export function winPct(e: MoveEval): number {
  if ('mate' in e) return e.mate > 0 ? 100 : 0
  return 50 + 50 * (2 / (1 + Math.exp(-CONFIG.winPctK * e.cp)) - 1)
}

export function moverWin(e: MoveEval, color: Color): number {
  const w = winPct(e)
  return color === 'w' ? w : 100 - w
}

/** Kehilangan peluang menang bagi pemain yang melangkah. `before` dan `after` dari sudut pandang putih. */
export function moveLoss(before: MoveEval, after: MoveEval, color: Color): number {
  return Math.max(0, moverWin(before, color) - moverWin(after, color))
}

export function baseLabel(loss: number, isBest: boolean): MoveLabel {
  const t = CONFIG.thresholds
  if (isBest) return 'best'
  if (loss <= t.excellent) return 'excellent'
  if (loss <= t.good) return 'good'
  if (loss <= t.inaccuracy) return 'inaccuracy'
  if (loss <= t.mistake) return 'mistake'
  return 'blunder'
}

export function moveAccuracy(loss: number): number {
  const { a, b, c } = CONFIG.accuracy
  return Math.min(100, Math.max(0, a * Math.exp(-b * loss) - c))
}

/** Rata-rata dari rata-rata aritmetika dan harmonik. null bila tidak ada langkah. */
export function playerAccuracy(accs: number[]): number | null {
  if (accs.length === 0) return null
  const n = accs.length
  const arith = accs.reduce((s, x) => s + x, 0) / n
  const floor = CONFIG.accuracy.harmonicFloor
  const harmonic = n / accs.reduce((s, x) => s + 1 / Math.max(x, floor), 0)
  return Math.round(((arith + harmonic) / 2) * 10) / 10
}
```

- [ ] **Step 5: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/game-review/lib/classify.test.ts`
Expected: PASS, 25 tes.

- [ ] **Step 6: Commit**

```bash
git add src/shared/types src/features/game-review/lib
git commit -m "feat(game-review): tipe domain, konfigurasi, dan matematika klasifikasi" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Deteksi pengorbanan material

**Files:**
- Create: `src/features/game-review/lib/sacrifice.ts`
- Test: `src/features/game-review/lib/sacrifice.test.ts`

**Interfaces:**
- Consumes: `CONFIG.sacrificeMaxPly`, `CONFIG.brilliant.minMaterialDeficit`; `Color`.
- Produces: `materialBalance(fen: string, color: Color): number`; `isSacrifice(args: { fenBefore: string; fenAfter: string; pv: string[]; color: Color }): boolean`. `pv` adalah garis utama dari posisi **setelah** langkah (`pv[0]` = langkah lawan).

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/game-review/lib/sacrifice.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { isSacrifice, materialBalance } from './sacrifice'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

// Putih: Ra1, Ke1. Hitam: Ke8, pion b6. Putih memainkan Ra5?? lalu bxa5.
const SAC_BEFORE = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
const SAC_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 1 1'

// Putih: Ra1, Ke1. Hitam: Ke8, benteng a5, pion b6. Putih Rxa5, bxa5: pertukaran seimbang.
const TRADE_BEFORE = '4k3/8/1p6/r7/8/8/8/R3K3 w - - 0 1'
const TRADE_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 0 1'

describe('materialBalance', () => {
  it('posisi awal seimbang', () => {
    expect(materialBalance(START, 'w')).toBe(0)
    expect(materialBalance(START, 'b')).toBe(0)
  })
  it('benteng vs pion', () => {
    expect(materialBalance(SAC_BEFORE, 'w')).toBe(4)
    expect(materialBalance(SAC_BEFORE, 'b')).toBe(-4)
  })
})

describe('isSacrifice', () => {
  it('benteng dikorbankan tanpa kompensasi = pengorbanan', () => {
    expect(
      isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['b6a5', 'e1e2'], color: 'w' }),
    ).toBe(true)
  })
  it('pertukaran seimbang bukan pengorbanan', () => {
    expect(
      isSacrifice({ fenBefore: TRADE_BEFORE, fenAfter: TRADE_AFTER, pv: ['b6a5', 'e1e2'], color: 'w' }),
    ).toBe(false)
  })
  it('pv terlalu pendek bukan pengorbanan', () => {
    expect(isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['b6a5'], color: 'w' })).toBe(false)
    expect(isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: [], color: 'w' })).toBe(false)
  })
  it('pv ganjil dipotong satu ply di akhir', () => {
    expect(
      isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['b6a5', 'e1e2', 'e8e7'], color: 'w' }),
    ).toBe(true)
  })
  it('langkah ilegal di pv = bukan pengorbanan, tidak melempar', () => {
    expect(
      isSacrifice({ fenBefore: SAC_BEFORE, fenAfter: SAC_AFTER, pv: ['a1a8', 'e1e2'], color: 'w' }),
    ).toBe(false)
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/sacrifice.test.ts`
Expected: FAIL, modul `./sacrifice` tidak ditemukan.

- [ ] **Step 3: Implementasi**

`src/features/game-review/lib/sacrifice.ts`:

```ts
import { Chess } from 'chess.js'
import type { Color } from '@/shared/types/chess'
import { CONFIG } from './config'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

/** Selisih material (milik `color` dikurangi milik lawan) dari FEN. P=1, N=3, B=3, R=5, Q=9. */
export function materialBalance(fen: string, color: Color): number {
  let bal = 0
  for (const ch of fen.split(' ')[0]) {
    const v = VALUE[ch.toLowerCase()]
    if (!v) continue
    const isWhitePiece = ch === ch.toUpperCase()
    bal += isWhitePiece === (color === 'w') ? v : -v
  }
  return bal
}

type Args = {
  fenBefore: string
  fenAfter: string
  /** Garis utama engine dari posisi SETELAH langkah (UCI). pv[0] adalah langkah lawan. */
  pv: string[]
  color: Color
}

/** Pengorbanan: selisih material pemain turun >= ambang di akhir garis utama dibanding sebelum langkah. */
export function isSacrifice({ fenBefore, fenAfter, pv, color }: Args): boolean {
  let line = pv.slice(0, CONFIG.sacrificeMaxPly)
  if (line.length % 2 === 1) line = line.slice(0, -1) // akhiri dengan langkah pemain
  if (line.length < 2) return false
  try {
    const chess = new Chess(fenAfter)
    for (const uci of line) {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    }
    const deficit = materialBalance(fenBefore, color) - materialBalance(chess.fen(), color)
    return deficit >= CONFIG.brilliant.minMaterialDeficit
  } catch {
    return false // FEN atau garis tidak valid: bukan pengorbanan
  }
}
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/game-review/lib/sacrifice.test.ts`
Expected: PASS, 7 tes.

- [ ] **Step 5: Commit**

```bash
git add src/features/game-review/lib/sacrifice.ts src/features/game-review/lib/sacrifice.test.ts
git commit -m "feat(game-review): deteksi pengorbanan material" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Klasifikasi seluruh game (Book, Brilliant, Great, Miss, akurasi)

**Files:**
- Create: `src/features/game-review/lib/classifyGame.ts`
- Test: `src/features/game-review/lib/classifyGame.test.ts`

**Interfaces:**
- Consumes: `moverWin`, `baseLabel`, `moveAccuracy`, `playerAccuracy` (Task 3); `isSacrifice` (Task 4); `CONFIG`.
- Produces:
  - `type MoveInfo = { ply: number; san: string; uci: string; color: Color; fenBefore: string; fenAfter: string; legalCount: number; captureSquare: string | null; isMate: boolean; isBook: boolean }`
  - `type GameClassification = { moves: AnalyzedMove[]; accuracy: { white: number | null; black: number | null } }`
  - `classifyGame(infos: MoveInfo[], evals: PositionEval[]): GameClassification`. `evals.length` harus `infos.length + 1`; posisi terminal sudah diberi `PositionEval` sintetis oleh pemanggil.

Urutan keputusan label per langkah (spec game-analysis bagian 5): Book (kontinu dari awal) → langkah terpaksa/mat = best → Brilliant → Great → Miss → label dasar.

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/game-review/lib/classifyGame.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { PositionEval } from '@/shared/types/chess'
import { classifyGame, type MoveInfo } from './classifyGame'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const SAC_BEFORE = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
const SAC_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 1 1'
const TRADE_BEFORE = '4k3/8/1p6/r7/8/8/8/R3K3 w - - 0 1'
const TRADE_AFTER = '4k3/8/1p6/R7/8/8/8/4K3 b - - 0 1'

/** Evaluasi (sudut pandang putih) dengan garis terbaik `pv`, dan garis kedua opsional. */
const ev = (cp: number, pv: string[] = [], second?: number): PositionEval => ({
  fen: START,
  lines: [{ eval: { cp }, pv }, ...(second === undefined ? [] : [{ eval: { cp: second }, pv: [] }])],
})

const mi = (ply: number, o: Partial<MoveInfo> = {}): MoveInfo => ({
  ply, san: 'x', uci: 'a2a3', color: ply % 2 === 1 ? 'w' : 'b',
  fenBefore: START, fenAfter: START, legalCount: 20,
  captureSquare: null, isMate: false, isBook: false, ...o,
})

/** Satu langkah putih yang dimainkan `a2a3` ketika engine menyarankan `e2e4`. */
const oneMove = (afterCp: number) => classifyGame([mi(1)], [ev(0, ['e2e4']), ev(afterCp)]).moves[0].label

describe('label dasar lewat classifyGame', () => {
  it('langkah = saran engine -> best', () => {
    expect(classifyGame([mi(1)], [ev(0, ['a2a3']), ev(0)]).moves[0].label).toBe('best')
  })
  it.each([
    [-10, 'excellent'], [-40, 'good'], [-80, 'inaccuracy'], [-150, 'mistake'], [-400, 'blunder'],
  ])('setelah cp %s -> %s', (cp, label) => expect(oneMove(cp)).toBe(label))

  it('eval mate ke mate (menang jadi kalah) = blunder', () => {
    const before: PositionEval = { fen: START, lines: [{ eval: { mate: 3 }, pv: ['e2e4'] }] }
    const after: PositionEval = { fen: START, lines: [{ eval: { mate: -2 }, pv: [] }] }
    expect(classifyGame([mi(1)], [before, after]).moves[0].label).toBe('blunder')
  })
  it('mengisi best dan eval', () => {
    const m = classifyGame([mi(1)], [ev(0, ['e2e4']), ev(-10)]).moves[0]
    expect(m.best).toBe('e2e4')
    expect(m.eval).toEqual({ cp: -10 })
  })
  it('jumlah evals salah -> melempar', () => {
    expect(() => classifyGame([mi(1)], [ev(0)])).toThrow()
  })
})

describe('kasus tepi', () => {
  it('satu langkah legal -> best walau eval jatuh', () => {
    expect(classifyGame([mi(1, { legalCount: 1 })], [ev(0, ['e2e4']), ev(-500)]).moves[0].label).toBe('best')
  })
  it('langkah mat -> best', () => {
    const after: PositionEval = { fen: START, lines: [{ eval: { mate: 1 }, pv: [] }] }
    expect(classifyGame([mi(1, { isMate: true })], [ev(0, ['e2e4']), after]).moves[0].label).toBe('best')
  })
})

describe('Book', () => {
  it('hanya kontinu dari awal, dan tidak dihitung dalam akurasi', () => {
    const infos = [mi(1, { isBook: true }), mi(2, { isBook: false }), mi(3, { isBook: true })]
    const evals = [ev(0, ['a2a3']), ev(0, ['a2a3']), ev(0, ['a2a3']), ev(0)]
    const r = classifyGame(infos, evals)
    expect(r.moves.map((m) => m.label)).toEqual(['book', 'best', 'best'])
  })
  it('semua book -> akurasi null', () => {
    const r = classifyGame([mi(1, { isBook: true })], [ev(0), ev(0)])
    expect(r.accuracy.white).toBeNull()
  })
})

describe('Great', () => {
  it('langkah terbaik dan satu-satunya yang bagus -> great', () => {
    const r = classifyGame([mi(1)], [ev(100, ['a2a3'], -100), ev(100)])
    expect(r.moves[0].label).toBe('great')
  })
  it('selisih pv1-pv2 kecil -> tetap best', () => {
    const r = classifyGame([mi(1)], [ev(100, ['a2a3'], 80), ev(100)])
    expect(r.moves[0].label).toBe('best')
  })
  it('tanpa garis kedua -> tidak great', () => {
    const r = classifyGame([mi(1)], [ev(100, ['a2a3']), ev(100)])
    expect(r.moves[0].label).toBe('best')
  })
  it('recapture di petak yang sama -> bukan great', () => {
    const infos = [mi(1, { captureSquare: 'e5' }), mi(2, { uci: 'a7a6', captureSquare: 'e5' })]
    const evals = [ev(0, ['a2a3']), ev(0, ['a7a6'], 200), ev(0)]
    expect(classifyGame(infos, evals).moves[1].label).toBe('best')
  })
  it('bukan recapture -> great', () => {
    const infos = [mi(1, { captureSquare: 'e5' }), mi(2, { uci: 'a7a6', captureSquare: 'd4' })]
    const evals = [ev(0, ['a2a3']), ev(0, ['a7a6'], 200), ev(0)]
    expect(classifyGame(infos, evals).moves[1].label).toBe('great')
  })
})

describe('Brilliant', () => {
  const sac = (beforeCp: number, afterCp: number, fenBefore = SAC_BEFORE, fenAfter = SAC_AFTER) =>
    classifyGame(
      [mi(1, { uci: 'a1a5', fenBefore, fenAfter })],
      [ev(beforeCp, ['a1a5']), ev(afterCp, ['b6a5', 'e1e2'])],
    ).moves[0].label

  it('pengorbanan, hampir terbaik, posisi seimbang -> brilliant', () => {
    expect(sac(20, 0)).toBe('brilliant')
  })
  it('sudah menang telak sebelum langkah -> bukan brilliant', () => {
    expect(sac(1000, 1000)).toBe('best')
  })
  it('posisi setelah pengorbanan lebih buruk dari seimbang -> bukan brilliant', () => {
    expect(sac(-100, -100)).toBe('best') // winAfter ≈ 41 < 45
  })
  it('tanpa pengorbanan material -> bukan brilliant', () => {
    expect(sac(20, 0, TRADE_BEFORE, TRADE_AFTER)).toBe('best')
  })
})

describe('Miss', () => {
  // ply 1: putih blunder. ply 2: hitam punya keunggulan besar tetapi bermain kurang akurat.
  const run = (ply1AfterCp: number, ply2AfterCp: number, ply1Best = false) =>
    classifyGame(
      [mi(1), mi(2, { uci: 'a7a6' })],
      [ev(0, [ply1Best ? 'a2a3' : 'e2e4']), ev(ply1AfterCp, ['e7e5']), ev(ply2AfterCp)],
    ).moves[1].label

  it('inaccuracy setelah blunder lawan dengan keunggulan -> miss', () => {
    expect(run(-400, -250)).toBe('miss')
  })
  it('tanpa kesalahan lawan sebelumnya -> tetap inaccuracy', () => {
    // putih memainkan langkah terbaik, hitam punya posisi seimbang lalu inaccuracy
    const r = classifyGame(
      [mi(1), mi(2, { uci: 'a7a6' })],
      [ev(0, ['a2a3']), ev(0, ['e7e5']), ev(80)],
    )
    expect(r.moves[1].label).toBe('inaccuracy')
  })
  it('blunder tidak diganti miss', () => {
    expect(run(-400, 0)).toBe('blunder')
  })
})

describe('akurasi', () => {
  it('semua langkah terbaik = 100', () => {
    const r = classifyGame([mi(1), mi(2, { uci: 'a7a6' })], [ev(0, ['a2a3']), ev(0, ['a7a6']), ev(0)])
    expect(r.accuracy).toEqual({ white: 100, black: 100 })
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/classifyGame.test.ts`
Expected: FAIL, modul `./classifyGame` tidak ditemukan.

- [ ] **Step 3: Implementasi**

`src/features/game-review/lib/classifyGame.ts`:

```ts
import type { AnalyzedMove, Color, MoveLabel, PositionEval } from '@/shared/types/chess'
import { baseLabel, moveAccuracy, moverWin, playerAccuracy } from './classify'
import { CONFIG } from './config'
import { isSacrifice } from './sacrifice'

export type MoveInfo = {
  ply: number // 1-based
  san: string
  uci: string
  color: Color
  fenBefore: string
  fenAfter: string
  legalCount: number // jumlah langkah legal di posisi sebelum langkah
  captureSquare: string | null // petak tujuan bila langkah menangkap
  isMate: boolean // langkah ini memberi skakmat
  isBook: boolean // posisi setelah langkah ada di data teori (kontinuitas dijaga di sini)
}

export type GameClassification = {
  moves: AnalyzedMove[]
  accuracy: { white: number | null; black: number | null }
}

/**
 * infos[i] adalah langkah ke-(i+1). evals[i] = posisi sebelum langkah itu, evals[i+1] = sesudahnya.
 * Posisi terminal harus sudah diberi PositionEval sintetis oleh pemanggil.
 */
export function classifyGame(infos: MoveInfo[], evals: PositionEval[]): GameClassification {
  if (evals.length !== infos.length + 1) {
    throw new Error(`evals harus berjumlah ${infos.length + 1}, dapat ${evals.length}`)
  }
  const out: AnalyzedMove[] = []
  const accs: Record<Color, number[]> = { w: [], b: [] }
  let bookActive = true

  infos.forEach((m, i) => {
    const before = evals[i].lines[0]
    const after = evals[i + 1].lines[0]
    const forced = m.legalCount === 1 || m.isMate
    const winBefore = moverWin(before.eval, m.color)
    const winAfter = moverWin(after.eval, m.color)
    const loss = forced ? 0 : Math.max(0, winBefore - winAfter)
    const bestUci = before.pv[0] ?? m.uci
    const isBest = forced || m.uci === bestUci

    bookActive = bookActive && m.isBook
    let label: MoveLabel
    if (bookActive) {
      label = 'book'
    } else {
      label = baseLabel(loss, isBest)
      const prev = out[i - 1]?.label

      const second = evals[i].lines[1]
      const isRecapture =
        i > 0 && infos[i - 1].captureSquare !== null && m.captureSquare === infos[i - 1].captureSquare

      if (
        !forced &&
        loss <= CONFIG.thresholds.excellent &&
        winBefore < CONFIG.brilliant.maxWinBefore &&
        winAfter >= CONFIG.brilliant.minWinAfter &&
        isSacrifice({ fenBefore: m.fenBefore, fenAfter: m.fenAfter, pv: after.pv, color: m.color })
      ) {
        label = 'brilliant'
      } else if (
        !forced &&
        isBest &&
        second !== undefined &&
        winBefore - moverWin(second.eval, m.color) >= CONFIG.great.minGap &&
        !isRecapture
      ) {
        label = 'great'
      } else if (
        (label === 'inaccuracy' || label === 'mistake') &&
        (prev === 'mistake' || prev === 'blunder') &&
        winBefore >= CONFIG.miss.minWinBefore
      ) {
        label = 'miss'
      }
    }

    if (label !== 'book') accs[m.color].push(moveAccuracy(loss))
    out.push({ ply: m.ply, san: m.san, uci: m.uci, eval: after.eval, best: bestUci, label })
  })

  return { moves: out, accuracy: { white: playerAccuracy(accs.w), black: playerAccuracy(accs.b) } }
}
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/game-review/lib`
Expected: PASS, 58 tes (classify 25 + sacrifice 7 + classifyGame 26).

- [ ] **Step 5: Commit**

```bash
git add src/features/game-review/lib/classifyGame.ts src/features/game-review/lib/classifyGame.test.ts
git commit -m "feat(game-review): klasifikasi game (Book, Brilliant, Great, Miss, akurasi)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Antarmuka Engine dan parser UCI

**Files:**
- Create: `src/shared/engine/engine.ts`, `src/shared/engine/uci.ts`
- Test: `src/shared/engine/uci.test.ts`

**Interfaces:**
- Consumes: `PositionEval`, `MoveEval`, `Color` (Task 3).
- Produces:
  - `type AnalyzeOptions = { fen: string; depth: number; multiPv: 1 | 2 }`
  - `interface Engine { analyze(opts): Promise<PositionEval>; stop(): void; dispose(): void }`
  - `class EngineError extends Error` (nama `'EngineError'`); `abortError(): Error` (nama `'AbortError'`)
  - `sideToMove(fen): Color`; `parseInfo(line: string, stm: Color): ParsedInfo | null` dengan `ParsedInfo = { multipv; depth; eval: MoveEval; pv: string[] }`. Skor diubah ke sudut pandang putih.

- [ ] **Step 1: Buat antarmuka**

`src/shared/engine/engine.ts`:

```ts
import type { PositionEval } from '@/shared/types/chess'

export type AnalyzeOptions = { fen: string; depth: number; multiPv: 1 | 2 }

export interface Engine {
  /** Satu analisis pada satu waktu. Panggilan lain antre. Hasil dari sudut pandang putih. */
  analyze(opts: AnalyzeOptions): Promise<PositionEval>
  /** Hentikan analisis berjalan dan semua antrean. Promise ditolak dengan AbortError. */
  stop(): void
  /** Matikan worker. */
  dispose(): void
}

export class EngineError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EngineError'
  }
}

export function abortError(): Error {
  const e = new Error('Dibatalkan')
  e.name = 'AbortError'
  return e
}
```

- [ ] **Step 2: Tulis tes yang gagal**

`src/shared/engine/uci.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { parseInfo, sideToMove } from './uci'

const LINE = 'info depth 12 seldepth 18 multipv 1 score cp 34 nodes 1000 nps 50000 time 20 pv e2e4 e7e5 g1f3'

describe('sideToMove', () => {
  it('membaca giliran dari FEN', () => {
    expect(sideToMove('8/8/8/8/8/8/8/K6k w - - 0 1')).toBe('w')
    expect(sideToMove('8/8/8/8/8/8/8/K6k b - - 0 1')).toBe('b')
  })
})

describe('parseInfo', () => {
  it('putih jalan: skor apa adanya', () => {
    expect(parseInfo(LINE, 'w')).toEqual({ multipv: 1, depth: 12, eval: { cp: 34 }, pv: ['e2e4', 'e7e5', 'g1f3'] })
  })
  it('hitam jalan: skor dibalik ke sudut pandang putih', () => {
    expect(parseInfo(LINE, 'b')!.eval).toEqual({ cp: -34 })
  })
  it('mate dibalik juga', () => {
    const l = 'info depth 10 multipv 1 score mate 3 pv d1h5'
    expect(parseInfo(l, 'w')!.eval).toEqual({ mate: 3 })
    expect(parseInfo(l, 'b')!.eval).toEqual({ mate: -3 })
  })
  it('skor 0 tidak menjadi -0', () => {
    expect(parseInfo('info depth 5 score cp 0 pv e2e4', 'b')!.eval).toEqual({ cp: 0 })
  })
  it('multipv default 1, dan promosi terbaca', () => {
    const r = parseInfo('info depth 5 score cp 10 pv a7a8q b1c3', 'w')!
    expect(r.multipv).toBe(1)
    expect(r.pv).toEqual(['a7a8q', 'b1c3'])
  })
  it('multipv 2', () => {
    expect(parseInfo(LINE.replace('multipv 1', 'multipv 2'), 'w')!.multipv).toBe(2)
  })
  it('mengabaikan lowerbound/upperbound, info string, dan baris tanpa pv', () => {
    expect(parseInfo(LINE.replace('score cp 34', 'score cp 34 lowerbound'), 'w')).toBeNull()
    expect(parseInfo('info string NNUE evaluation using nn.nnue', 'w')).toBeNull()
    expect(parseInfo('info depth 3 currmove e2e4 currmovenumber 1', 'w')).toBeNull()
    expect(parseInfo('bestmove e2e4', 'w')).toBeNull()
  })
})
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run src/shared/engine/uci.test.ts`
Expected: FAIL, modul `./uci` tidak ditemukan.

- [ ] **Step 4: Implementasi**

`src/shared/engine/uci.ts`:

```ts
import type { Color, MoveEval } from '@/shared/types/chess'

export type ParsedInfo = { multipv: number; depth: number; eval: MoveEval; pv: string[] }

export function sideToMove(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w'
}

/**
 * Urai satu baris `info` dari engine. Skor Stockfish dari sisi yang sedang jalan;
 * diubah ke sudut pandang putih. Baris tanpa skor/pv, atau skor parsial (lower/upperbound), diabaikan.
 */
export function parseInfo(line: string, stm: Color): ParsedInfo | null {
  if (!line.startsWith('info ') || /\b(lowerbound|upperbound)\b/.test(line)) return null
  const depth = /\bdepth (\d+)/.exec(line)
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line)
  const pv = /\bpv ((?:[a-h][1-8][a-h][1-8][qrbn]? ?)+)/.exec(line)
  if (!depth || !score || !pv) return null
  const sign = stm === 'w' ? 1 : -1
  const value = Number(score[2]) * sign || 0 // `|| 0` menghindari -0
  const multipv = Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1)
  return {
    multipv,
    depth: Number(depth[1]),
    eval: score[1] === 'cp' ? { cp: value } : { mate: value },
    pv: pv[1].trim().split(' '),
  }
}
```

- [ ] **Step 5: Jalankan, pastikan lulus**

Run: `npx vitest run src/shared/engine/uci.test.ts`
Expected: PASS, 8 tes.

- [ ] **Step 6: Commit**

```bash
git add src/shared/engine/engine.ts src/shared/engine/uci.ts src/shared/engine/uci.test.ts
git commit -m "feat(engine): antarmuka Engine dan parser UCI" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Pembungkus Worker Stockfish

**Files:**
- Create: `src/shared/engine/stockfish.ts`
- Test: `src/shared/engine/stockfish.test.ts` (Worker palsu), `src/shared/engine/stockfish.smoke.test.ts` (Stockfish asli di Node)

**Interfaces:**
- Consumes: `Engine`, `AnalyzeOptions`, `EngineError`, `abortError` (Task 6); `parseInfo`, `sideToMove`, `ParsedInfo`.
- Produces: `interface WorkerLike { postMessage(msg: string): void; terminate(): void; onmessage: ((e: { data: unknown }) => void) | null; onerror: ((e: unknown) => void) | null }`; `createStockfish(opts: { createWorker: () => WorkerLike; hashMb: number; timeoutMs?: number }): Engine`.

Perilaku: satu analisis pada satu waktu (antrean); `stop()` dan `dispose()` mematikan worker, menolak analisis berjalan dan antrean dengan `AbortError`; worker dibuat ulang pada panggilan berikutnya; timeout (bawaan 60 detik) menolak dengan `EngineError` dan mematikan worker.

- [ ] **Step 1: Tulis tes Worker palsu (gagal)**

`src/shared/engine/stockfish.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { createStockfish, type WorkerLike } from './stockfish'

const WHITE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const BLACK_FEN = '8/8/8/8/8/8/8/K6k b - - 0 1'

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null
  onerror: WorkerLike['onerror'] = null
  terminated = false
  cmds: string[] = []
  constructor(private script: (cmd: string, w: FakeWorker) => void) {}
  emit(...lines: string[]) {
    setTimeout(() => {
      if (!this.terminated) lines.forEach((l) => this.onmessage?.({ data: l }))
    }, 0)
  }
  postMessage(m: string) {
    this.cmds.push(m)
    this.script(m, this)
  }
  terminate() {
    this.terminated = true
  }
}

/** Engine palsu: menjawab handshake, dan `go` dengan baris yang diberikan `goReply`. */
function setup(goReply: (fen: string) => string[] | null) {
  const workers: FakeWorker[] = []
  let busy = false
  let fen = ''
  const create = () => {
    const w = new FakeWorker((cmd, self) => {
      if (cmd === 'uci') self.emit('id name Fake', 'uciok')
      else if (cmd === 'isready') self.emit('readyok')
      else if (cmd.startsWith('position fen ')) fen = cmd.slice('position fen '.length)
      else if (cmd.startsWith('go ')) {
        if (busy) throw new Error('go dijalankan paralel')
        const reply = goReply(fen)
        if (reply === null) return // tidak menjawab (untuk tes timeout)
        busy = true
        setTimeout(() => (busy = false), 0) // dijadwalkan sebelum emit: bersih tepat sebelum bestmove tiba
        self.emit(...reply, 'bestmove e2e4')
      }
    })
    workers.push(w)
    return w
  }
  return { create, workers }
}

const REPLY = ['info depth 8 multipv 1 score cp 30 pv e2e4 e7e5', 'info depth 8 multipv 2 score cp 10 pv d2d4 d7d5']

describe('createStockfish', () => {
  it('mengatur Threads dan Hash, dan mengembalikan garis terurut', async () => {
    const { create, workers } = setup(() => REPLY)
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const r = await engine.analyze({ fen: WHITE_FEN, depth: 8, multiPv: 2 })
    expect(r.lines.map((l) => l.eval)).toEqual([{ cp: 30 }, { cp: 10 }])
    expect(workers[0].cmds).toContain('setoption name Threads value 1')
    expect(workers[0].cmds).toContain('setoption name Hash value 16')
    expect(workers[0].cmds).toContain('setoption name MultiPV value 2')
    expect(workers[0].cmds).toContain('go depth 8')
  })

  it('menormalkan skor ke sudut pandang putih dan memakai info terakhir per multipv', async () => {
    const { create } = setup(() => [
      'info depth 8 multipv 2 score cp 80 pv h1h2',
      'info depth 8 multipv 1 score cp 50 pv h1g1',
      'info depth 10 multipv 1 score cp 60 pv h1g1',
    ])
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const r = await engine.analyze({ fen: BLACK_FEN, depth: 10, multiPv: 2 })
    expect(r.lines.map((l) => l.eval)).toEqual([{ cp: -60 }, { cp: -80 }])
  })

  it('menjalankan analisis satu per satu', async () => {
    const { create } = setup(() => REPLY)
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const [a, b] = await Promise.all([
      engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 }),
      engine.analyze({ fen: BLACK_FEN, depth: 5, multiPv: 1 }),
    ])
    expect(a.fen).toBe(WHITE_FEN)
    expect(b.fen).toBe(BLACK_FEN) // setup() melempar bila dua `go` tumpang tindih
  })

  it('stop() menolak analisis berjalan dan antrean dengan AbortError, lalu worker dibuat ulang', async () => {
    const { create, workers } = setup((fen) => (fen === BLACK_FEN ? null : REPLY))
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    const running = engine.analyze({ fen: BLACK_FEN, depth: 5, multiPv: 1 })
    const queued = engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })
    const settled = Promise.allSettled([running, queued])
    await new Promise((r) => setTimeout(r, 20))
    engine.stop()
    const [a, b] = await settled
    expect(a.status === 'rejected' && a.reason.name).toBe('AbortError')
    expect(b.status === 'rejected' && b.reason.name).toBe('AbortError')
    expect(workers[0].terminated).toBe(true)

    const again = await engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })
    expect(again.lines.length).toBe(2)
    expect(workers.length).toBe(2)
  })

  it('timeout menolak dengan EngineError dan mematikan worker', async () => {
    const { create, workers } = setup(() => null)
    const engine = createStockfish({ createWorker: create, hashMb: 16, timeoutMs: 30 })
    await expect(engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })).rejects.toMatchObject({
      name: 'EngineError',
    })
    expect(workers[0].terminated).toBe(true)
  })

  it('worker yang gagal dimuat menolak dengan EngineError', async () => {
    const engine = createStockfish({
      hashMb: 16,
      createWorker: () => {
        const w = new FakeWorker(() => setTimeout(() => w.onerror?.({}), 0))
        return w
      },
    })
    await expect(engine.analyze({ fen: WHITE_FEN, depth: 5, multiPv: 1 })).rejects.toMatchObject({
      name: 'EngineError',
    })
  })

  it('FEN dengan newline ditolak sebelum dikirim', async () => {
    const { create, workers } = setup(() => REPLY)
    const engine = createStockfish({ createWorker: create, hashMb: 16 })
    await expect(engine.analyze({ fen: 'x\nquit', depth: 5, multiPv: 1 })).rejects.toMatchObject({
      name: 'EngineError',
    })
    expect(workers.length).toBe(0)
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/shared/engine/stockfish.test.ts`
Expected: FAIL, modul `./stockfish` tidak ditemukan.

- [ ] **Step 3: Implementasi**

`src/shared/engine/stockfish.ts`:

```ts
import type { PositionEval } from '@/shared/types/chess'
import { abortError, EngineError, type AnalyzeOptions, type Engine } from './engine'
import { parseInfo, sideToMove, type ParsedInfo } from './uci'

/** Bagian dari Worker yang dipakai. Worker asli memenuhi bentuk ini (lewat cast). */
export interface WorkerLike {
  postMessage(msg: string): void
  terminate(): void
  onmessage: ((e: { data: unknown }) => void) | null
  onerror: ((e: unknown) => void) | null
}

export type StockfishOptions = {
  createWorker: () => WorkerLike
  hashMb: number
  /** Batas waktu satu analisis, dan batas waktu start engine. */
  timeoutMs?: number
}

export function createStockfish({ createWorker, hashMb, timeoutMs = 60_000 }: StockfishOptions): Engine {
  let worker: WorkerLike | null = null
  let ready: Promise<WorkerLike> | null = null
  let listener: ((line: string) => void) | null = null
  let rejectCurrent: ((e: Error) => void) | null = null
  let generation = 0
  let chain: Promise<unknown> = Promise.resolve()

  /** Matikan worker, tolak pekerjaan yang sedang berjalan. Worker dibuat ulang pada panggilan berikutnya. */
  function kill(reason: Error) {
    worker?.terminate()
    worker = null
    ready = null
    listener = null
    const r = rejectCurrent
    rejectCurrent = null
    r?.(reason)
  }

  /** Tunggu baris yang memenuhi `done`, atau gagal bila timeout / kill. */
  function waitFor(done: (line: string) => boolean, label: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => kill(new EngineError(`Engine tidak menjawab (${label})`)), timeoutMs)
      rejectCurrent = (e) => {
        clearTimeout(timer)
        reject(e)
      }
      listener = (line) => {
        if (!done(line)) return
        clearTimeout(timer)
        listener = null
        rejectCurrent = null
        resolve()
      }
    })
  }

  function start(): Promise<WorkerLike> {
    if (ready) return ready
    const p = (async () => {
      const w = createWorker()
      worker = w
      w.onmessage = (e) => listener?.(String(e.data))
      w.onerror = () => kill(new EngineError('Engine gagal dimuat'))
      const uciok = waitFor((l) => l === 'uciok', 'uci')
      w.postMessage('uci')
      await uciok
      w.postMessage('setoption name Threads value 1')
      w.postMessage(`setoption name Hash value ${hashMb}`)
      const readyok = waitFor((l) => l === 'readyok', 'isready')
      w.postMessage('isready')
      await readyok
      return w
    })()
    ready = p
    p.catch(() => {
      if (ready === p) ready = null
    })
    return p
  }

  async function run(opts: AnalyzeOptions, myGeneration: number): Promise<PositionEval> {
    if (/[\r\n]/.test(opts.fen)) throw new EngineError('FEN tidak valid')
    if (myGeneration !== generation) throw abortError()
    const w = await start()
    if (myGeneration !== generation) throw abortError()
    const stm = sideToMove(opts.fen)
    const lines = new Map<number, ParsedInfo>()
    const finished = waitFor((line) => {
      if (line.startsWith('bestmove')) return true
      const info = parseInfo(line, stm)
      if (info) lines.set(info.multipv, info)
      return false
    }, 'analisis')
    w.postMessage(`setoption name MultiPV value ${opts.multiPv}`)
    w.postMessage(`position fen ${opts.fen}`)
    w.postMessage(`go depth ${opts.depth}`)
    await finished
    const sorted = [...lines.values()].sort((a, b) => a.multipv - b.multipv)
    if (sorted.length === 0) throw new EngineError('Engine tidak mengembalikan evaluasi')
    return { fen: opts.fen, lines: sorted.map((l) => ({ eval: l.eval, pv: l.pv })) }
  }

  return {
    analyze(opts) {
      const g = generation
      const p = chain.then(() => run(opts, g))
      chain = p.catch(() => undefined)
      return p
    },
    stop() {
      generation++
      kill(abortError())
    },
    dispose() {
      generation++
      kill(abortError())
    },
  }
}
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run src/shared/engine/stockfish.test.ts`
Expected: PASS, 7 tes.

- [ ] **Step 5: Tulis uji asap dengan Stockfish asli**

Tes ini menjalankan engine sungguhan (paket npm `stockfish`, varian lite-single) sebagai proses Node dan membungkusnya sebagai `WorkerLike`. Ini memverifikasi protokol UCI, normalisasi sudut pandang (hitam jalan → skor tetap dari sudut pandang putih), dan pembatalan. Uji di browser iOS/Android dilakukan manual di Task 12.

`src/shared/engine/stockfish.smoke.test.ts`:

```ts
// Uji asap dengan Stockfish ASLI (lite, single-thread) dari paket npm `stockfish`, dijalankan sebagai proses Node.
// Memastikan protokol UCI, normalisasi sudut pandang, dan pembatalan bekerja dengan engine sungguhan.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { createStockfish, type WorkerLike } from './stockfish'

const enginePath = (createRequire(import.meta.url)('stockfish') as { findEngine(f: string): string }).findEngine('lite-single')

/** Membungkus proses engine sebagai WorkerLike: stdin = postMessage, stdout per baris = onmessage. */
function nodeWorker(): WorkerLike {
  const child = spawn(process.execPath, [enginePath], { stdio: 'pipe' })
  const w: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (cmd) => child.stdin.write(cmd + '\n'),
    terminate: () => child.kill(),
  }
  let buf = ''
  child.stdout.on('data', (chunk: Buffer) => {
    buf += chunk.toString()
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    lines.forEach((l) => w.onmessage?.({ data: l.trim() }))
  })
  child.on('error', (e) => w.onerror?.(e))
  return w
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
// Hitam jalan dan bisa memberi mat dalam 1 dengan Qh4# (1. f3 e5 2. g4).
const MATE_IN_1_BLACK = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'

describe('Stockfish asli', () => {
  it('posisi awal: seimbang, dua garis, pv tidak kosong', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    try {
      const r = await engine.analyze({ fen: START, depth: 8, multiPv: 2 })
      expect(r.lines.length).toBe(2)
      const first = r.lines[0].eval
      expect('cp' in first && Math.abs(first.cp)).toBeLessThan(100)
      expect(r.lines[0].pv.length).toBeGreaterThan(0)
    } finally {
      engine.dispose()
    }
  }, 30_000)

  it('hitam jalan: hitam memberi mat dalam 1 -> mate negatif (sudut pandang putih)', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    try {
      const r = await engine.analyze({ fen: MATE_IN_1_BLACK, depth: 6, multiPv: 1 })
      expect(r.lines[0].eval).toEqual({ mate: -1 })
      expect(r.lines[0].pv[0]).toBe('d8h4')
    } finally {
      engine.dispose()
    }
  }, 30_000)

  it('skor setelah 1.e4 (hitam jalan) tetap dari sudut pandang putih: tidak jauh negatif', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    try {
      const r = await engine.analyze({ fen: AFTER_E4, depth: 8, multiPv: 1 })
      const e = r.lines[0].eval
      expect('cp' in e && e.cp).toBeGreaterThan(-100)
    } finally {
      engine.dispose()
    }
  }, 30_000)

  it('stop() membatalkan analisis dalam proses', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    const p = engine.analyze({ fen: START, depth: 40, multiPv: 1 })
    const settled = p.then(() => 'ok', (e: Error) => e.name)
    setTimeout(() => engine.stop(), 300)
    expect(await settled).toBe('AbortError')
  }, 30_000)
})
```

- [ ] **Step 6: Jalankan**

Run: `npx vitest run src/shared/engine`
Expected: PASS, 19 tes (uci 8 + stockfish 7 + smoke 4), total di bawah beberapa detik. Bila smoke gagal dengan `ENOENT ... .wasm`, jangan memakai `require('stockfish')(...)` di dalam Vitest (pemuat Node-nya salah menebak nama `.wasm`); pakai `spawn` seperti pada berkas di atas.

- [ ] **Step 7: Commit**

```bash
git add src/shared/engine
git commit -m "feat(engine): pembungkus Stockfish dengan antrean, batal, dan timeout" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Orkestrasi review (PGN → engine → label)

**Files:**
- Create: `src/features/game-review/lib/review.ts`, `src/features/game-review/lib/sample.ts`
- Test: `src/features/game-review/lib/review.test.ts`

**Interfaces:**
- Consumes: `Engine`, `abortError` (Task 6); `classifyGame`, `MoveInfo`, `GameClassification` (Task 5); `CONFIG.maxPly`.
- Produces:
  - `class ReviewError extends Error` (nama `'ReviewError'`)
  - `parseGame(pgn: string, isBook: (epd: string) => boolean): { infos: MoveInfo[]; fens: string[]; terminal: { eval: MoveEval; pv: string[] } | null }`
  - `type ReviewOptions = { pgn; engine: Engine; depth: number; isBook?; onProgress?: (done: number, total: number) => void; signal?: AbortSignal; beforeEach?: () => Promise<void> }`
  - `type ReviewResult = GameClassification & { fens: string[]; evals: PositionEval[] }` (`fens[i]` = posisi setelah `i` ply)
  - `reviewGame(opts: ReviewOptions): Promise<ReviewResult>`
  - `SAMPLE_PGN: string` (Opera Game, 33 ply, berakhir skakmat)

Catatan perilaku: posisi terakhir yang sudah selesai (skakmat atau remis) tidak dikirim ke engine; diberi evaluasi sintetis (`mate: ±1` atau `cp: 0`). Pembatalan lewat `signal` memanggil `engine.stop()` dan menolak dengan `AbortError`; tidak ada hasil parsial.

- [ ] **Step 1: Buat PGN contoh**

`src/features/game-review/lib/sample.ts`:

```ts
/** Opera Game (Morphy vs. Duke of Brunswick & Count Isouard, 1858). Berisi pengorbanan ratu 16. Qb8+. */
export const SAMPLE_PGN =
  '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 ' +
  '9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 ' +
  '15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0'
```

- [ ] **Step 2: Tulis tes yang gagal**

`src/features/game-review/lib/review.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { abortError, type Engine } from '@/shared/engine/engine'
import { parseGame, reviewGame } from './review'
import { SAMPLE_PGN as OPERA } from './sample'

const FOOLS_MATE = '1. f3 e5 2. g4 Qh4#'
/** Engine palsu: semua posisi seimbang, tanpa saran langkah. */
function fakeEngine(): Engine & { fens: string[] } {
  const fens: string[] = []
  return {
    fens,
    analyze: async (o) => {
      fens.push(o.fen)
      return { fen: o.fen, lines: [{ eval: { cp: 0 }, pv: [] }, { eval: { cp: 0 }, pv: [] }] }
    },
    stop: () => {},
    dispose: () => {},
  }
}

describe('parseGame', () => {
  it('mengubah PGN menjadi info langkah dan FEN', () => {
    const g = parseGame(FOOLS_MATE, () => false)
    expect(g.infos.map((m) => m.san)).toEqual(['f3', 'e5', 'g4', 'Qh4#'])
    expect(g.infos.map((m) => m.uci)).toEqual(['f2f3', 'e7e5', 'g2g4', 'd8h4'])
    expect(g.infos.map((m) => m.color)).toEqual(['w', 'b', 'w', 'b'])
    expect(g.fens.length).toBe(5)
    expect(g.infos[0].legalCount).toBe(20)
    expect(g.infos[3].isMate).toBe(true)
    expect(g.terminal).toEqual({ eval: { mate: -1 }, pv: [] }) // hitam memberi mat
  })
  it('mencatat petak penangkapan', () => {
    const g = parseGame(OPERA, () => false)
    expect(g.infos[6].captureSquare).toBe('e5') // ply 7 = 4. dxe5
    expect(g.infos[6].san).toBe('dxe5')
    expect(g.infos[0].captureSquare).toBeNull()
  })
  it('isBook dipanggil dengan EPD 4 bidang', () => {
    const seen: string[] = []
    parseGame(FOOLS_MATE, (e) => (seen.push(e), false))
    expect(seen[0].split(' ').length).toBe(4)
  })
  it('PGN tanpa langkah atau rusak -> ReviewError', () => {
    expect(() => parseGame('', () => false)).toThrowError(/PGN/)
    expect(() => parseGame('ini bukan pgn', () => false)).toThrowError(/PGN/)
  })
})

describe('reviewGame', () => {
  it('menganalisis tiap posisi non-terminal dan mengembalikan satu hasil per ply', async () => {
    const engine = fakeEngine()
    const progress: number[] = []
    const r = await reviewGame({
      pgn: FOOLS_MATE, engine, depth: 8, onProgress: (d) => progress.push(d),
    })
    expect(engine.fens.length).toBe(4) // posisi terakhir (skakmat) tidak dianalisis
    expect(r.moves.length).toBe(4)
    expect(r.fens.length).toBe(5)
    expect(r.evals.length).toBe(5)
    expect(progress).toEqual([1, 2, 3, 4, 5])
    expect(r.moves[3].label).toBe('best') // langkah mat
  })

  it('game Opera: 33 ply, posisi mat tidak dianalisis', async () => {
    const engine = fakeEngine()
    const r = await reviewGame({ pgn: OPERA, engine, depth: 8 })
    expect(r.moves.length).toBe(33)
    expect(engine.fens.length).toBe(33)
  })

  it('signal yang dibatalkan menghentikan analisis dan tidak mengembalikan hasil', async () => {
    const engine = fakeEngine()
    const ctl = new AbortController()
    const p = reviewGame({
      pgn: OPERA, engine, depth: 8, signal: ctl.signal, onProgress: (d) => d === 2 && ctl.abort(),
    })
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    expect(engine.fens.length).toBe(2)
  })

  it('abort saat analisis berjalan memanggil engine.stop()', async () => {
    let stopped = false
    let rejectAnalyze: (e: Error) => void = () => {}
    const engine: Engine = {
      analyze: () => new Promise((_, rej) => (rejectAnalyze = rej)),
      stop: () => {
        stopped = true
        rejectAnalyze(abortError())
      },
      dispose: () => {},
    }
    const ctl = new AbortController()
    const p = reviewGame({ pgn: FOOLS_MATE, engine, depth: 8, signal: ctl.signal })
    setTimeout(() => ctl.abort(), 5)
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    expect(stopped).toBe(true)
  })

  it('beforeEach dipanggil sebelum tiap posisi', async () => {
    let n = 0
    await reviewGame({ pgn: FOOLS_MATE, engine: fakeEngine(), depth: 8, beforeEach: async () => void n++ })
    expect(n).toBe(5)
  })
})
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/review.test.ts`
Expected: FAIL, modul `./review` tidak ditemukan.

- [ ] **Step 4: Implementasi**

`src/features/game-review/lib/review.ts`:

```ts
import { Chess } from 'chess.js'
import { abortError, type Engine } from '@/shared/engine/engine'
import type { PositionEval } from '@/shared/types/chess'
import { CONFIG } from './config'
import { classifyGame, type GameClassification, type MoveInfo } from './classifyGame'

export class ReviewError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ReviewError'
  }
}

export type ReviewOptions = {
  pgn: string
  engine: Engine
  depth: number
  /** Posisi (EPD) ada di data teori? Bawaan: tidak pernah. Akan diisi fitur `openings` nanti. */
  isBook?: (epd: string) => boolean
  onProgress?: (done: number, total: number) => void
  signal?: AbortSignal
  /** Dipanggil sebelum tiap posisi; dipakai untuk menjeda saat tab tersembunyi. */
  beforeEach?: () => Promise<void>
}

export type ReviewResult = GameClassification & {
  /** fens[i] = posisi setelah i ply (fens[0] = posisi awal). */
  fens: string[]
  evals: PositionEval[]
}

const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export function parseGame(pgn: string, isBook: (epd: string) => boolean) {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    throw new ReviewError('PGN tidak valid')
  }
  const history = chess.history({ verbose: true })
  if (history.length === 0) throw new ReviewError('PGN tidak berisi langkah')
  if (history.length > CONFIG.maxPly) throw new ReviewError(`Game terlalu panjang (maks ${CONFIG.maxPly} ply)`)

  const infos: MoveInfo[] = history.map((m, i) => ({
    ply: i + 1,
    san: m.san,
    uci: m.from + m.to + (m.promotion ?? ''),
    color: m.color,
    fenBefore: m.before,
    fenAfter: m.after,
    legalCount: new Chess(m.before).moves().length,
    captureSquare: m.captured ? m.to : null,
    isMate: m.san.endsWith('#'),
    isBook: isBook(epd(m.after)),
  }))
  const fens = [history[0].before, ...history.map((m) => m.after)]

  // Posisi terakhir yang sudah selesai tidak dikirim ke engine.
  const last = history[history.length - 1]
  const end = new Chess(last.after)
  let terminal: PositionEval['lines'][number] | null = null
  if (end.isCheckmate()) terminal = { eval: { mate: last.color === 'w' ? 1 : -1 }, pv: [] }
  else if (end.isGameOver()) terminal = { eval: { cp: 0 }, pv: [] }

  return { infos, fens, terminal }
}

export async function reviewGame(o: ReviewOptions): Promise<ReviewResult> {
  const { infos, fens, terminal } = parseGame(o.pgn, o.isBook ?? (() => false))
  const stop = () => o.engine.stop()
  o.signal?.addEventListener('abort', stop, { once: true })
  try {
    const evals: PositionEval[] = []
    for (let i = 0; i < fens.length; i++) {
      if (o.signal?.aborted) throw abortError()
      await o.beforeEach?.()
      if (i === fens.length - 1 && terminal) {
        evals.push({ fen: fens[i], lines: [terminal] })
      } else {
        evals.push(await o.engine.analyze({ fen: fens[i], depth: o.depth, multiPv: 2 }))
      }
      o.onProgress?.(i + 1, fens.length)
    }
    return { fens, evals, ...classifyGame(infos, evals) }
  } finally {
    o.signal?.removeEventListener('abort', stop)
  }
}
```

- [ ] **Step 5: Jalankan, pastikan lulus**

Run: `npx vitest run src/features/game-review/lib/review.test.ts`
Expected: PASS, 9 tes.

- [ ] **Step 6: Commit**

```bash
git add src/features/game-review/lib/review.ts src/features/game-review/lib/review.test.ts src/features/game-review/lib/sample.ts
git commit -m "feat(game-review): orkestrasi review PGN ke label" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Metadata label

**Files:**
- Create: `src/features/game-review/lib/labelMeta.ts`
- Test: `src/features/game-review/lib/labelMeta.test.ts`

**Interfaces:**
- Produces: `LABEL_META: Record<MoveLabel, { symbol: string; name: string }>`; `LABEL_ORDER: MoveLabel[]`; `labelCounts(moves): { white: Record<MoveLabel, number>; black: Record<MoveLabel, number> }`; `keyMoments(moves): AnalyzedMove[]` (blunder, mistake, miss); `formatEval(e: MoveEval): string` (`"+0.34"`, `"-1.20"`, `"#3"`).

- [ ] **Step 1: Tulis tes yang gagal**

`src/features/game-review/lib/labelMeta.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { AnalyzedMove, MoveLabel } from '@/shared/types/chess'
import { formatEval, keyMoments, LABEL_META, labelCounts, LABEL_ORDER } from './labelMeta'

const mv = (ply: number, label: MoveLabel): AnalyzedMove => ({
  ply, san: 'x', uci: 'a2a3', eval: { cp: 0 }, best: 'a2a3', label,
})

describe('labelMeta', () => {
  it('semua 10 label punya simbol unik dan nama', () => {
    expect(LABEL_ORDER.length).toBe(10)
    const symbols = LABEL_ORDER.map((l) => LABEL_META[l].symbol)
    expect(new Set(symbols).size).toBe(10)
  })
  it('labelCounts memisahkan putih (ply ganjil) dan hitam', () => {
    const c = labelCounts([mv(1, 'best'), mv(2, 'blunder'), mv(3, 'best'), mv(4, 'good')])
    expect(c.white.best).toBe(2)
    expect(c.black.blunder).toBe(1)
    expect(c.black.good).toBe(1)
    expect(c.white.blunder).toBe(0)
  })
  it('keyMoments hanya blunder, mistake, miss', () => {
    const r = keyMoments([mv(1, 'best'), mv(2, 'blunder'), mv(3, 'miss'), mv(4, 'inaccuracy'), mv(5, 'mistake')])
    expect(r.map((m) => m.ply)).toEqual([2, 3, 5])
  })
  it('formatEval', () => {
    expect(formatEval({ cp: 34 })).toBe('+0.34')
    expect(formatEval({ cp: -120 })).toBe('-1.20')
    expect(formatEval({ cp: 0 })).toBe('0.00')
    expect(formatEval({ mate: 3 })).toBe('#3')
    expect(formatEval({ mate: -2 })).toBe('#-2')
  })
})
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/labelMeta.test.ts`
Expected: FAIL, modul `./labelMeta` tidak ditemukan.

- [ ] **Step 3: Implementasi**

`src/features/game-review/lib/labelMeta.ts`:

```ts
import type { AnalyzedMove, MoveLabel } from '@/shared/types/chess'

/** Simbol dan nama tiap label. Warna ada di theme.css (`.label-<nama>`); simbol memastikan label tidak bergantung warna saja. */
export const LABEL_META: Record<MoveLabel, { symbol: string; name: string }> = {
  brilliant: { symbol: '!!', name: 'Brilliant' },
  great: { symbol: '!', name: 'Great' },
  best: { symbol: '★', name: 'Best' },
  excellent: { symbol: '✓', name: 'Excellent' },
  good: { symbol: '·', name: 'Good' },
  book: { symbol: 'B', name: 'Book' },
  inaccuracy: { symbol: '?!', name: 'Inaccuracy' },
  mistake: { symbol: '?', name: 'Mistake' },
  miss: { symbol: '✕', name: 'Miss' },
  blunder: { symbol: '??', name: 'Blunder' },
}

export const LABEL_ORDER = Object.keys(LABEL_META) as MoveLabel[]

const empty = () => Object.fromEntries(LABEL_ORDER.map((l) => [l, 0])) as Record<MoveLabel, number>

/** Jumlah tiap label per pemain. Ply ganjil = putih. */
export function labelCounts(moves: AnalyzedMove[]): { white: Record<MoveLabel, number>; black: Record<MoveLabel, number> } {
  const out = { white: empty(), black: empty() }
  for (const m of moves) out[m.ply % 2 === 1 ? 'white' : 'black'][m.label]++
  return out
}

/** Langkah yang layak dilompati di daftar momen kunci. */
export function keyMoments(moves: AnalyzedMove[]): AnalyzedMove[] {
  return moves.filter((m) => m.label === 'blunder' || m.label === 'mistake' || m.label === 'miss')
}

/** Teks evaluasi dari sudut pandang putih: "+0.34", "-1.20", "#3", "#-2". */
export function formatEval(e: { cp: number } | { mate: number }): string {
  if ('mate' in e) return `#${e.mate}`
  const v = (e.cp / 100).toFixed(2)
  return e.cp > 0 ? `+${v}` : v
}
```

- [ ] **Step 4: Jalankan seluruh tes**

Run: `npm test`
Expected: PASS, 90 tes di 8 berkas.

- [ ] **Step 5: Commit**

```bash
git add src/features/game-review/lib/labelMeta.ts src/features/game-review/lib/labelMeta.test.ts
git commit -m "feat(game-review): simbol, hitungan label, dan momen kunci" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Penghubung browser (engine asli dan hook)

**Files:**
- Create: `src/shared/engine/browser.ts`, `src/shared/lib/visibility.ts`, `src/features/game-review/hooks/useGameReview.ts`

**Interfaces:**
- Consumes: `createStockfish`, `WorkerLike` (Task 7); `reviewGame`, `ReviewResult` (Task 8); `public/engine/engine.json` (Task 1).
- Produces:
  - `createBrowserEngine(): Promise<Engine>`
  - `whenVisible(): Promise<void>`
  - `type ReviewState = { status: 'idle' } | { status: 'running'; done: number; total: number } | { status: 'done'; result: ReviewResult } | { status: 'error'; message: string }`
  - `useGameReview(): { state: ReviewState; start(pgn: string, depth: number): Promise<void>; cancel(): void }`

Tugas ini bergantung pada browser sehingga tidak punya tes unit; diverifikasi di Task 11 dan 12. Hook menjaga satu hal yang rawan: analisis lama yang dibatalkan tidak boleh menimpa state analisis baru (`isCurrent()`).

- [ ] **Step 1: Buat `visibility.ts`**

`src/shared/lib/visibility.ts`:

```ts
/** Resolve segera bila tab terlihat; bila tersembunyi, tunggu sampai terlihat lagi (hemat baterai). */
export function whenVisible(): Promise<void> {
  if (!document.hidden) return Promise.resolve()
  return new Promise((resolve) => {
    const onChange = () => {
      if (document.hidden) return
      document.removeEventListener('visibilitychange', onChange)
      resolve()
    }
    document.addEventListener('visibilitychange', onChange)
  })
}
```

- [ ] **Step 2: Buat `browser.ts`**

`src/shared/engine/browser.ts`:

```ts
import type { Engine } from './engine'
import { createStockfish, type WorkerLike } from './stockfish'

/**
 * Membuat engine Stockfish di browser. Nama berkas engine dibaca dari /engine/engine.json
 * yang dibuat oleh `npm run copy-engine` (nama berkas Stockfish memuat nomor versi).
 */
export async function createBrowserEngine(): Promise<Engine> {
  let js: string
  try {
    const res = await fetch('/engine/engine.json')
    js = ((await res.json()) as { js: string }).js
  } catch {
    throw new Error('Berkas engine tidak ditemukan. Jalankan: npm run copy-engine')
  }
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  return createStockfish({
    hashMb: isTouch ? 16 : 32,
    createWorker: () => new Worker(`/engine/${js}`) as unknown as WorkerLike,
  })
}
```

- [ ] **Step 3: Buat hook**

`src/features/game-review/hooks/useGameReview.ts`:

```ts
import { useCallback, useEffect, useRef, useState } from 'react'
import { createBrowserEngine } from '@/shared/engine/browser'
import type { Engine } from '@/shared/engine/engine'
import { whenVisible } from '@/shared/lib/visibility'
import { reviewGame, type ReviewResult } from '../lib/review'

export type ReviewState =
  | { status: 'idle' }
  | { status: 'running'; done: number; total: number }
  | { status: 'done'; result: ReviewResult }
  | { status: 'error'; message: string }

export function useGameReview() {
  const [state, setState] = useState<ReviewState>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)
  const engine = useRef<Engine | null>(null)

  const start = useCallback(async (pgn: string, depth: number) => {
    controller.current?.abort()
    const mine = new AbortController()
    controller.current = mine
    const isCurrent = () => controller.current === mine
    setState({ status: 'running', done: 0, total: 0 })
    try {
      engine.current ??= await createBrowserEngine()
      const result = await reviewGame({
        pgn,
        engine: engine.current,
        depth,
        signal: mine.signal,
        beforeEach: whenVisible,
        onProgress: (done, total) => isCurrent() && setState({ status: 'running', done, total }),
      })
      if (isCurrent()) setState({ status: 'done', result })
    } catch (e) {
      if (!isCurrent()) return // sudah digantikan analisis lain
      if (mine.signal.aborted || (e as Error).name === 'AbortError') setState({ status: 'idle' })
      else setState({ status: 'error', message: e instanceof Error ? e.message : 'Analisis gagal' })
    }
  }, [])

  const cancel = useCallback(() => controller.current?.abort(), [])

  useEffect(
    () => () => {
      controller.current?.abort()
      engine.current?.dispose()
    },
    [],
  )

  return { state, start, cancel }
}
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: tanpa error.

- [ ] **Step 5: Commit**

```bash
git add src/shared/engine/browser.ts src/shared/lib/visibility.ts src/features/game-review/hooks
git commit -m "feat: penghubung browser untuk engine dan hook useGameReview" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 11: UI review dan halaman

**Files:**
- Create: `src/shared/components/board/Board.tsx`, `src/features/game-review/components/{LabelBadge,MoveList,EvalGraph,Summary,ReviewWorkbench}.tsx`, `src/features/game-review/index.ts`
- Modify: `src/routes/index.tsx`

**Interfaces:**
- Consumes: `Button` (Task 2); kelas CSS dari `theme.css` (Task 2); `useGameReview` (Task 10); `LABEL_META`, `labelCounts`, `keyMoments`, `formatEval` (Task 9); `winPct` (Task 3); `SAMPLE_PGN` (Task 8); `defaultDepth`, `CONFIG` (Task 3).
- Produces: `ReviewWorkbench` (diekspor lewat `@/features/game-review`); rute `/`.

- [ ] **Step 1: Papan**

`src/shared/components/board/Board.tsx`:

```tsx
import { useEffect, useRef } from 'react'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { Key } from 'chessground/types'
import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.brown.css'
import 'chessground/assets/chessground.cburnett.css'

type Props = {
  fen: string
  /** Langkah terakhir (UCI), disorot. */
  lastMove?: string
  /** Langkah terbaik engine (UCI), digambar sebagai panah. */
  bestMove?: string
  orientation?: 'white' | 'black'
}

const squares = (uci: string) => [uci.slice(0, 2), uci.slice(2, 4)] as [Key, Key]

/** Papan hanya-lihat. Satu-satunya berkas yang menyentuh Chessground (GPL-3.0), jadi mudah diganti. */
export function Board({ fen, lastMove, bestMove, orientation = 'white' }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)

  useEffect(() => {
    api.current = Chessground(el.current!, { viewOnly: true, coordinates: true, animation: { enabled: false } })
    return () => {
      api.current?.destroy()
      api.current = null
    }
  }, [])

  useEffect(() => {
    const best = bestMove ? squares(bestMove) : null
    api.current?.set({
      fen,
      orientation,
      lastMove: lastMove ? squares(lastMove) : undefined,
      drawable: { autoShapes: best ? [{ orig: best[0], dest: best[1], brush: 'green' }] : [] },
    })
  }, [fen, lastMove, bestMove, orientation])

  return (
    <div className="board-frame">
      <div ref={el} className="board" />
    </div>
  )
}
```

Bila `typecheck` mengeluhkan impor `.css` (`TS2882`), pastikan `"vite/client"` ada di `types` pada `tsconfig.json` (Task 1 Step 6) atau buat `src/vite-env.d.ts` berisi `/// <reference types="vite/client" />`.

- [ ] **Step 2: Komponen kecil**

`src/features/game-review/components/LabelBadge.tsx`:

```tsx
import type { MoveLabel } from '@/shared/types/chess'
import { LABEL_META } from '../lib/labelMeta'

/** Simbol + warna. Nama label tersedia untuk pembaca layar dan tooltip. */
export function LabelBadge({ label }: { label: MoveLabel }) {
  const { symbol, name } = LABEL_META[label]
  return (
    <span className={`label label-${label}`} role="img" aria-label={name} title={name}>
      {symbol}
    </span>
  )
}
```

`src/features/game-review/components/MoveList.tsx`:

```tsx
import { useEffect, useRef } from 'react'
import type { AnalyzedMove } from '@/shared/types/chess'
import { LabelBadge } from './LabelBadge'

type Props = { moves: AnalyzedMove[]; ply: number; onSelect: (ply: number) => void }

export function MoveList({ moves, ply, onSelect }: Props) {
  const list = useRef<HTMLOListElement>(null)

  // Gulir hanya daftar (bukan halaman) agar langkah aktif selalu terlihat.
  useEffect(() => {
    const box = list.current
    const active = box?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!box || !active) return
    const b = box.getBoundingClientRect()
    const a = active.getBoundingClientRect()
    if (a.top < b.top) box.scrollTop -= b.top - a.top
    else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom
  }, [ply])

  const rows: AnalyzedMove[][] = []
  for (let i = 0; i < moves.length; i += 2) rows.push(moves.slice(i, i + 2))
  return (
    <ol ref={list} className="move-list">
      {rows.map((row, r) => (
        <li key={r}>
          <span className="move-num">{r + 1}.</span>
          {row.map((m) => (
            <button
              key={m.ply}
              type="button"
              className="move-btn"
              aria-current={m.ply === ply ? 'true' : undefined}
              onClick={() => onSelect(m.ply)}
            >
              <span className="mono">{m.san}</span>
              <LabelBadge label={m.label} />
            </button>
          ))}
        </li>
      ))}
    </ol>
  )
}
```

`src/features/game-review/components/EvalGraph.tsx`:

```tsx
import type { MouseEvent } from 'react'
import type { PositionEval } from '@/shared/types/chess'
import { winPct } from '../lib/classify'

type Props = { evals: PositionEval[]; ply: number; onSelect: (ply: number) => void }

/** Grafik peluang menang putih (area putih = keunggulan putih). Klik untuk melompat ke ply. */
export function EvalGraph({ evals, ply, onSelect }: Props) {
  const n = evals.length - 1
  const pts = evals.map((e, i) => `${i},${100 - winPct(e.lines[0].eval)}`).join(' ')
  const onClick = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onSelect(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n))))
  }
  return (
    <svg
      viewBox={`0 0 ${n} 100`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Grafik evaluasi game"
      className="eval-graph"
      onClick={onClick}
    >
      <rect x={0} y={0} width={n} height={100} fill="var(--color-ink)" />
      <polygon points={`0,100 ${pts} ${n},100`} fill="var(--color-paper)" />
      <line x1={0} x2={n} y1={50} y2={50} stroke="var(--color-accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <line x1={ply} x2={ply} y1={0} y2={100} stroke="var(--color-accent-2)" strokeWidth={4} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
```

`src/features/game-review/components/Summary.tsx`:

```tsx
import type { AnalyzedMove } from '@/shared/types/chess'
import { keyMoments, LABEL_META, LABEL_ORDER, labelCounts } from '../lib/labelMeta'
import { LabelBadge } from './LabelBadge'

type Props = {
  moves: AnalyzedMove[]
  accuracy: { white: number | null; black: number | null }
  onSelect: (ply: number) => void
}

const fmt = (a: number | null) => (a === null ? '–' : a.toFixed(1))

export function Summary({ moves, accuracy, onSelect }: Props) {
  const counts = labelCounts(moves)
  const moments = keyMoments(moves)
  return (
    <div className="summary">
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
                <span className="mono">{Math.ceil(m.ply / 2)}{m.ply % 2 === 1 ? '.' : '...'} {m.san}</span>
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

- [ ] **Step 3: `ReviewWorkbench`**

`src/features/game-review/components/ReviewWorkbench.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { useGameReview } from '../hooks/useGameReview'
import { defaultDepth, clampDepth, CONFIG } from '../lib/config'
import { formatEval } from '../lib/labelMeta'
import { SAMPLE_PGN } from '../lib/sample'
import { EvalGraph } from './EvalGraph'
import { LabelBadge } from './LabelBadge'
import { MoveList } from './MoveList'
import { Summary } from './Summary'

export function ReviewWorkbench() {
  const [pgn, setPgn] = useState('')
  const [depth, setDepth] = useState<number>(CONFIG.depth.desktop)
  const [ply, setPly] = useState(0)
  const { state, start, cancel } = useGameReview()
  const result = state.status === 'done' ? state.result : null
  const running = state.status === 'running'

  // Depth bawaan bergantung perangkat; dibaca setelah mount agar HTML awal sama di semua perangkat.
  useEffect(() => setDepth(defaultDepth(window.matchMedia('(pointer: coarse)').matches)), [])
  useEffect(() => setPly(0), [result])

  useEffect(() => {
    if (!result) return
    const last = result.moves.length
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(last, p + 1))
      else if (e.key === 'Home') setPly(0)
      else if (e.key === 'End') setPly(last)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [result])

  const move = result && ply > 0 ? result.moves[ply - 1] : null

  return (
    <main className="page">
      <h1>le-chess</h1>

      <section className="panel" aria-label="Masukkan game">
        <label htmlFor="pgn">PGN</label>
        <textarea id="pgn" rows={6} maxLength={50_000} value={pgn} onChange={(e) => setPgn(e.target.value)} placeholder="Tempel PGN di sini" />
        <div className="row">
          <label htmlFor="depth">Depth</label>
          <input id="depth" type="number" min={CONFIG.depth.min} max={CONFIG.depth.max} value={depth} onChange={(e) => setDepth(Number(e.target.value))} onBlur={() => setDepth(clampDepth(depth))} />
          <Button onClick={() => { const d = clampDepth(depth); setDepth(d); start(pgn, d) }} disabled={running || !pgn.trim()}>Analisis</Button>
          {running && <Button variant="outline" onClick={cancel}>Batal</Button>}
          <Button variant="outline" onClick={() => setPgn(SAMPLE_PGN)} disabled={running}>Contoh</Button>
        </div>
        {state.status === 'running' && (
          <p>
            <progress max={state.total || 1} value={state.done} /> <span className="mono">{state.done}/{state.total}</span>
          </p>
        )}
        {state.status === 'error' && <p role="alert" className="error">{state.message}</p>}
      </section>

      {result && (
        <section className="review" aria-label="Hasil analisis">
          <div className="board-col">
            <Board
              fen={result.fens[ply]}
              lastMove={move?.uci}
              bestMove={result.evals[ply].lines[0].pv[0]}
            />
            <div className="row nav">
              <Button variant="outline" aria-label="Ke awal" onClick={() => setPly(0)}>⏮</Button>
              <Button variant="outline" aria-label="Mundur" onClick={() => setPly((p) => Math.max(0, p - 1))}>◀</Button>
              <Button variant="outline" aria-label="Maju" onClick={() => setPly((p) => Math.min(result.moves.length, p + 1))}>▶</Button>
              <Button variant="outline" aria-label="Ke akhir" onClick={() => setPly(result.moves.length)}>⏭</Button>
            </div>
            <p className="now" aria-live="polite">
              {move ? (<><span className="mono">{move.san}</span> <LabelBadge label={move.label} /> </>) : 'Posisi awal '}
              <span className="mono">{formatEval(result.evals[ply].lines[0].eval)}</span>
            </p>
            <EvalGraph evals={result.evals} ply={ply} onSelect={setPly} />
          </div>
          <div className="side-col">
            <MoveList moves={result.moves} ply={ply} onSelect={setPly} />
            <Summary moves={result.moves} accuracy={result.accuracy} onSelect={setPly} />
          </div>
        </section>
      )}
    </main>
  )
}
```

- [ ] **Step 4: API publik fitur dan rute**

`src/features/game-review/index.ts`:

```ts
export { ReviewWorkbench } from './components/ReviewWorkbench'
```

`src/routes/index.tsx` (ganti isi sementara dari Task 2):

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { ReviewWorkbench } from '@/features/game-review'

export const Route = createFileRoute('/')({ component: ReviewWorkbench })
```

- [ ] **Step 5: Typecheck dan seluruh tes**

Run: `npm run typecheck && npm test`
Expected: tanpa error; 90 tes lulus.

- [ ] **Step 6: Verifikasi manual di browser desktop**

Run: `npm run dev`, buka halaman. Centang satu per satu:

1. Halaman memuat tanpa error di konsol. Bila impor Chessground gagal saat render di server (`document is not defined`), muat `Board` secara malas: `const Board = lazy(() => import('@/shared/components/board/Board').then(m => ({ default: m.Board })))` dibungkus `<Suspense>`, atau sebagai komponen yang hanya dirender setelah mount.
2. Klik **Contoh**: textarea terisi Opera Game. Tombol **Analisis** aktif.
3. Klik **Analisis**: bar progres berjalan sampai `34/34`, lalu papan, daftar langkah, grafik, dan ringkasan muncul. Di tab Network, `/engine/stockfish-*-lite-single.js` dan `.wasm` terunduh dengan status 200 (bukan HTML).
4. Tiap langkah di daftar punya simbol label. Hover/baca layar menyebut nama label.
5. Panah kiri/kanan, Home, End menggerakkan papan; klik langkah dan klik grafik melompat ke ply itu. Panah hijau saran engine tampil di papan. **Daftar langkah menggulir sendiri** ke langkah aktif (tekan End: daftar turun ke langkah terakhir; halaman tidak ikut bergulir).
6. Ringkasan menampilkan akurasi kedua pemain (dua angka antara 0 dan 100) dan "Momen kunci". Selama analisis, bar progres berwarna hitam dengan border tema (bukan hijau bawaan browser).
7. Klik **Analisis** lagi, lalu **Batal** di tengah jalan: kembali ke keadaan awal tanpa error dan tanpa hasil lama yang tersisa; analisis ulang setelahnya tetap berjalan.
8. Tempel teks sembarang ("bukan pgn") lalu Analisis: muncul pesan galat "PGN tidak valid" atau "PGN tidak berisi langkah", bukan crash.
9. Ganti tab browser saat analisis berjalan, lalu kembali: analisis berlanjut sampai selesai.
10. Perkecil jendela ke lebar HP (~390px): papan di atas, panel di bawah; semua tombol minimal 44px; tidak ada scroll horizontal (jendela Chrome desktop berhenti di sekitar 588px, jadi uji lebar yang lebih sempit lewat mode perangkat DevTools).
11. Tombol Analisis, Contoh, Batal, dan empat tombol navigasi papan memakai gaya tombol fisik dan beranimasi saat ditekan (lihat Tugas 2 Step 6).
12. **Semua elemen serasi:** panel PGN, papan, grafik evaluasi, daftar langkah, dan tabel ringkasan sama-sama bersudut 16px dengan border tebal dan lip hitam di bawah; input dan tombol langkah bersudut 12px dengan lip 3px; label langkah bersudut 8px dengan lip 2px; bar progres berbentuk pil. Tahan klik pada satu tombol langkah: ia turun sekitar 3px dan lip-nya hilang; kartu dan papan tidak bergerak.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: UI review game (papan, daftar langkah, grafik, ringkasan)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Ukur di perangkat nyata dan kalibrasi label

**Files:**
- Create: `docs/superpowers/notes/2026-12-game-review-calibration.md`
- Modify (hanya bila perlu): `src/features/game-review/lib/config.ts`; `docs/superpowers/specs/2026-11-19-game-analysis-design.md` (bagian 10, hasil pengukuran)

Tugas ini menjawab risiko yang sengaja ditunda spec (game-analysis bagian 10, poin 3 dan 4; arsitektur bagian 12, poin 5 dan 7). Tidak ada kode baru kecuali penyetelan `config.ts`.

**Hasil awal yang sudah diketahui**

*Desktop, sudah diukur* (Chrome, 6 core, Stockfish lite single-thread di Web Worker, Opera Game, 34 posisi, `multiPv: 2`): depth 12 sekitar 0,8-1,0 detik; depth 14 sekitar 4,4-4,9 detik. Akurasi pada depth 14: putih 89.0, hitam 79.8.

*Label pada Opera Game:* `10. Nxb5`, `12. O-O-O`, `14. Rd1`, dan `16. Qb8+` berlabel Great.
- **`Qb8+` tidak berlabel Brilliant**: sebelum langkah itu engine sudah melihat `mate 2` untuk putih (win% 100), sehingga `moverWin(sebelum) ≥ 90` menggugurkan syarat Brilliant. Itu sesuai spec ("pemain belum menang telak"), tetapi pengorbanan ratu klasik ini mungkin layak Brilliant menurut chess.com; periksa apakah chess.com menandainya demikian. Catat sebagai kasus uji kalibrasi, jangan diubah tanpa data dari game lain (prinsip: presisi lebih penting daripada recall untuk Brilliant).
- **Depth rendah bisa menghasilkan label salah.** Pada depth 10, `15. Bxd7+` berlabel **Blunder**, padahal itu langkah kuat; pada depth 12 dan 14 tidak. Karena itu UI membatasi depth ke 12-30 (`clampDepth`, `CONFIG.depth.min/max`). Saat kalibrasi, bandingkan hasil antar depth 12, 14, dan 16.

- [ ] **Step 1: Ukur waktu di HP nyata**

```bash
npm run dev -- --host
```

Buka alamat jaringan lokal (`http://<IP-laptop>:<port>`) di iPhone (Safari) dan HP Android. Analisis **Contoh** pada depth bawaan (12) dan sekali pada depth 14. Catat di berkas catatan: model HP, browser, depth, waktu total, apakah HP terasa panas, apakah analisis berhenti saat layar dikunci atau tab disembunyikan. Bila engine gagal dimuat di iOS, catat pesan galat persisnya.

- [ ] **Step 2: Kumpulkan game nyata**

Unduh sekitar 20 game Anda sendiri dari chess.com (menu Archive atau Game Review → Download PGN). Campurkan: rapid dan blitz, menang dan kalah, beberapa dengan pengorbanan.

- [ ] **Step 3: Bandingkan dengan Game Review chess.com**

Untuk tiap game, bandingkan label di le-chess dengan Game Review chess.com. Catat di tabel berkas catatan: game, langkah, label le-chess, label chess.com. Fokus pada tiga hal:
- **Label dasar** (Best/Excellent/Good/Inaccuracy/Mistake/Blunder): sebagian besar harus sama.
- **Brilliant dan Great**: hampir tidak boleh salah positif. Sedikit kehilangan (le-chess lebih jarang memberi) diterima.
- **Miss**: hanya muncul setelah kesalahan lawan dan saat Anda punya keunggulan.

- [ ] **Step 4: Setel hanya lewat `config.ts`**

Bila selisihnya konsisten, ubah nilai di `CONFIG` (ambang `thresholds`, `great.minGap`, `brilliant.*`, `miss.minWinBefore`). Jangan mengubah logika di `classifyGame.ts`. Setelah tiap perubahan: `npm test` harus tetap lulus (tes memakai nilai konfigurasi, jadi bila ada yang gagal, perbarui angka ujinya dan jelaskan di catatan).

- [ ] **Step 5: Perbarui spec dengan hasil pengukuran**

Di `docs/superpowers/specs/2026-11-19-game-analysis-design.md` bagian 7 ("Perkiraan waktu") ganti perkiraan kasar dengan angka terukur, dan di bagian 10 tandai poin 3 dan 6 dengan hasilnya.

- [ ] **Step 6: Commit**

```bash
git add docs src/features/game-review/lib/config.ts
git commit -m "docs: hasil pengukuran waktu dan kalibrasi label" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

## Cakupan terhadap spec (self-review)

| Spec | Tugas |
|---|---|
| Arsitektur 2 (stack), 3A (tema), 13 (struktur) | 1, 2, semua berkas mengikuti struktur |
| Arsitektur 4 (`chess/classify`, `chess/engine`, `chess/review`) | 3-5, 6-7, 8 |
| Analisis 2 (engine, normalisasi sudut pandang, antrean, ketahanan) | 6, 7 |
| Analisis 3 (alur), 4 (matematika), 5 (label khusus), 6 (config) | 3, 4, 5, 8 |
| Analisis 7 (hanya atas permintaan, jeda tab, depth) | 8 (`beforeEach`), 10 (`whenVisible`), 11 |
| Analisis 8 (antarmuka, simbol label) | 9, 11 |
| Analisis 9 (pengujian: unit, uji asap engine, integrasi, kalibrasi) | 3-9 (unit dan integrasi), 7 (asap Node), 12 (asap perangkat dan kalibrasi) |
| Analisis 10 (risiko: waktu/suhu iOS, kalibrasi) | 12 |

Belum tercakup dan disengaja (lihat "Keputusan di plan ini"): registri engine, Lc0, simpan ke database, impor chess.com, label Book (menunggu `openings`), bottom sheet, `localStorage` depth, PWA/CSP.
