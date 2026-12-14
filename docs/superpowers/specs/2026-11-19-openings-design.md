# le-chess: Fitur Belajar Bukaan (Versi 1)

Tanggal: 2026-11-19
Status: Draf untuk ditinjau
Dokumen terkait: `2026-11-19-architecture-design.md`, `2026-11-19-data-model-design.md`, `2026-11-19-game-analysis-design.md`

## 1. Tujuan dan batas

Pengguna dapat:
1. **Menjelajah bukaan** di papan: langkah populer di tiap posisi beserta statistik menang/remis/kalah.
2. **Melihat bukaan di game sendiri:** nama bukaan, titik keluar dari teori, dan statistik hasil per bukaan.
3. **Menyusun repertoar** (jalur bukaan yang ingin dihafal) dan **berlatih** dengan jadwal ulang sistem kotak Leitner.

**Di luar cakupan versi 1:** repertoar bercabang (pohon varian), latihan per posisi, penjelasan teori dalam teks atau video, studi endgame dan taktik, serta pembuatan repertoar otomatis dari game pengguna.

Dua fitur dipisah sesuai struktur repo: `features/openings` (data ECO, explorer, statistik bukaan pengguna) dan `features/repertoire` (editor, latihan, jadwal).

## 2. Data bukaan lokal (ECO)

**Sumber:** daftar bukaan terbuka dari repositori `lichess-org/chess-openings` (berkas TSV berisi kode ECO, nama, dan PGN). Berkas sumber disimpan di `data/eco/` dengan atribusi, dan lisensinya diverifikasi sebelum rilis (bagian 9).

**Dibangun saat build, bukan saat dijalankan.** Skrip `scripts/build-eco.ts` memutar tiap baris dengan `chess.js` dan menghasilkan `public/eco.json`. Hasilnya dikomit agar build aplikasi tidak bergantung pada skrip atau jaringan.

```jsonc
{
  "version": 1,
  "positions": {
    // kunci = EPD (4 bidang pertama FEN: bidak, giliran, rokade, en passant)
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -": { "eco": "B00", "name": "King's Pawn Game" },
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -": null   // posisi di jalur, tanpa nama sendiri
  },
  "next": {
    // EPD -> langkah lanjutan (UCI) yang ada di data ECO, untuk mode tanpa statistik
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -": ["e2e4", "d2d4", "g1f3"]
  }
}
```

- Kunci memakai **EPD**, bukan urutan langkah, sehingga **transposisi** (urutan langkah berbeda, posisi sama) dikenali sebagai bukaan yang sama.
- `positions` memuat semua posisi di sepanjang jalur ECO. Posisi yang muncul sebagai kunci berarti "masih teori". Hanya posisi akhir sebuah baris ECO yang punya nama.
- Perkiraan ukuran: sekitar 10 ribu posisi, ratusan KB mentah dan sekitar 100 KB terkompres. Di-cache oleh service worker (offline) dan dimuat sekali per sesi.

### API modul (`features/openings/lib/eco.ts`, fungsi murni)

```ts
type Opening = { eco: string; name: string }

identify(uciMoves: string[]): {
  opening: Opening | null            // bukaan bernama terdalam di jalur game
  leftTheoryPly: number | null       // ply pertama yang posisinya TIDAK ada di data ECO; null bila seluruh game masih teori
}

isBookPosition(epd: string): boolean          // dipakai fitur analisis untuk label Book
openingAt(epd: string): Opening | null
nextMoves(epd: string): string[]              // langkah lanjutan menurut ECO (kosong bila tidak ada)
findPositionByName(name: string): string | null   // untuk tautan "buka di explorer"
```

`identify` berjalan sepanjang game dan mengambil nama non-null **terakhir** yang ditemui selama posisi masih ada di data ECO. Begitu posisi keluar dari data, `leftTheoryPly` ditetapkan dan nama bukaan tidak berubah lagi.

## 3. Deteksi bukaan di game

- **Saat impor:** fitur `game-import` memanggil `identify` (lewat `openings/index.ts`) dan mengisi `games.opening_eco` dan `games.opening_name` (kolom sudah ada di model data).
- **Saat dibuka:** UI menghitung ulang `leftTheoryPly` dari PGN (murah) dan menampilkan "Keluar teori di langkah 7 (…Nxe4)". Tidak disimpan di database.
- **Game tanpa bukaan dikenal** (misalnya langkah pertama tidak umum) menampilkan "Bukaan tidak dikenal" dan kolom ECO kosong.

## 4. Opening explorer

### 4.1 Perilaku

Explorer menyimpan **jalur langkah dari posisi awal** (`path: string[]` UCI), bukan hanya posisi acak. Dengan begitu jalur saat ini selalu diketahui dan bisa disimpan ke repertoar.

- Papan dan daftar langkah populer di posisi sekarang. Menekan langkah di daftar atau memainkannya di papan menambah ke `path`.
- Tombol: mundur satu langkah, ke awal, dan pilihan sumber data (**Master** atau **Lichess**).
- Tiap langkah menampilkan jumlah game, bilah proporsi menang putih / remis / menang hitam, dan persentasenya sebagai teks (tidak hanya warna).
- Nama dan kode ECO bukaan di posisi itu ditampilkan bila ada (`openingAt`).
- Tombol **Tambah ke repertoar** menyimpan `path` saat ini sebagai jalur baru (membuka dialog nama dan warna).

### 4.2 Server function `openingStats`

```ts
openingStats({ fen: string, db: 'masters' | 'lichess' }): Promise<{
  total: number
  moves: { uci: string; san: string; white: number; draws: number; black: number }[]
  opening: { eco: string; name: string } | null
}>
```

- **Wajib login.** Sesi diverifikasi sebelum memanggil layanan luar.
- **Validasi (Zod):** `db` dari enum tertutup. `fen` string pendek yang lolos validasi `chess.js`. Selain itu ditolak dengan galat yang jelas.
- **Token Lichess** (`LICHESS_TOKEN`) hanya ada di server dan tidak pernah dikirim ke browser.
- **Batas laju** per pengguna pada server function ini, ditambah debounce di klien dan cache TanStack Query per `(fen, db)` selama sesi, agar menjelajah bolak-balik tidak memanggil ulang.
- **Cache sisi server** per `(fen, db)` dengan masa berlaku sekitar 24 jam, karena statistik berubah lambat. Mekanisme persisnya (Cache API platform atau header CDN) ditentukan saat implementasi sesuai tempat deploy.
- **Hormati batas Lichess:** satu permintaan pada satu waktu per pengguna dan jeda ketika menerima 429 (panduan Lichess: tunggu sekitar satu menit). Angka pastinya diverifikasi (bagian 9).
- **Normalisasi:** respons Lichess dipetakan ke bentuk di atas. Field lain dibuang agar kontrak internal stabil bila format sumber berubah.

### 4.3 Mode tanpa statistik (cadangan)

Bila `openingStats` gagal, offline, atau terkena batas: explorer tetap berfungsi dengan data ECO lokal.
- Daftar langkah berasal dari `nextMoves(epd)` tanpa angka, dengan keterangan "Statistik tidak tersedia".
- Nama bukaan tetap muncul dari `openingAt`.
- Pesan galat singkat dengan tombol "Coba lagi". Papan dan penjelajahan tidak terblokir.

## 5. Statistik bukaan pengguna ("Bukaan saya")

Tab di halaman bukaan. Data berasal dari query di dokumen model data (pengelompokan `games` menurut `opening_eco` dan `opening_name`, dibatasi RLS ke milik pengguna).

- Tabel: bukaan, jumlah game, menang, remis, kalah, persentase menang. Bisa difilter per warna (`user_color`) dan jenis waktu (`time_class`).
- **Bukaan terlemah:** urut menurut persentase menang terendah, hanya bukaan dengan minimal 5 game agar tidak menyesatkan.
- Tiap baris punya tautan **Buka di explorer** (lewat `findPositionByName`, bila ditemukan).
- Game tanpa `user_color` (PGN tempelan tanpa pemain yang dikenal) tidak ikut dihitung dan itu dinyatakan di UI.

## 6. Repertoar

### 6.1 Model

Satu **jalur** = deretan langkah UCI dari posisi awal, dengan warna sisi yang dilatih, nama, dan status latihan (`box`, `due_at`, `last_result`, `last_reviewed_at`). Skema ada di dokumen model data (`repertoire_lines`, maksimal 60 ply, maksimal 500 jalur per pengguna).

Versi 1 sengaja memakai **jalur lurus** (bukan pohon). Jalur yang berbagi awalan boleh ada berdampingan dan masing-masing dilatih sendiri.

### 6.2 Membuat dan mengubah jalur

- **Dari explorer:** tombol Tambah ke repertoar.
- **Dari editor:** papan kosong dari posisi awal, pengguna memainkan langkah (divalidasi `chess.js`), memilih warna dan nama, lalu menyimpan. Bisa menghapus langkah terakhir.
- Menyunting hanya nama dan langkah. Mengubah langkah mengembalikan status latihan ke kotak 1 dan `due_at` ke sekarang.
- Peringatan (tidak memblokir) bila jalur identik sudah ada.
- Daftar jalur: nama, warna, nama bukaan dari `identify`, kotak, dan jatuh tempo. Ada hitungan "jatuh tempo hari ini".

### 6.3 Sesi latihan

1. Ambil jalur yang jatuh tempo: `due_at <= now()` urut `due_at`, maksimal 20 per sesi.
2. Untuk tiap jalur, papan menghadap warna pengguna. Langkah **lawan** dimainkan otomatis dengan jeda singkat dari jalur yang tersimpan. Bila pengguna bermain hitam, langkah putih pertama dimainkan otomatis.
3. Pengguna memainkan langkahnya sendiri (seret atau ketuk). Langkah yang dimainkan dibandingkan dengan langkah yang tersimpan:
   - **Benar:** berlanjut.
   - **Salah:** langkah dikembalikan, langkah yang benar diperlihatkan, jalur ditandai **gagal**, dan sesi jalur itu dilanjutkan sampai akhir supaya pengguna melihat sisa jalurnya.
4. Hasil jalur: **berhasil** bila semua langkah pengguna benar pada percobaan pertama, selain itu **gagal**.
5. Layar akhir: jumlah berhasil dari total, daftar jalur yang gagal, dan jadwal terdekat berikutnya.

Tidak ada petunjuk bertahap di versi 1. Tombol "Tampilkan jawaban" ada dan langsung dihitung sebagai gagal.

### 6.4 Penjadwalan (`features/repertoire/lib/leitner.ts`, fungsi murni)

```ts
const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35]  // indeks = nomor kotak tujuan (1-5), indeks 0 tidak dipakai

nextState(box: number, success: boolean, now: Date): { box: number; dueAt: Date }
```

- **Berhasil:** `box = min(box + 1, 5)`, `dueAt = now + INTERVAL_DAYS[box baru]` hari.
- **Gagal:** `box = 1`, `dueAt = now + 1 hari`.
- Jalur baru mulai di kotak 1 dengan `due_at = now()`, sehingga langsung muncul di sesi berikutnya.
- Interval ada di kode, bukan database, agar bisa disetel tanpa migrasi.

### 6.5 Logika sesi (`features/repertoire/lib/session.ts`, fungsi murni)

Mesin keadaan kecil tanpa React: diberi jalur dan warna, ia menentukan langkah otomatis lawan berikutnya, memeriksa langkah pengguna, dan melaporkan hasil jalur. Komponen UI hanya merender keadaan dan meneruskan masukan. Pemisahan ini membuat logika latihan bisa dites tanpa papan.

### 6.6 Penyimpanan hasil

Setelah tiap jalur selesai, hasilnya dihitung dengan `nextState` dan ditulis dengan satu `update` ke `repertoire_lines` (`box`, `due_at`, `last_result`, `last_reviewed_at`). Penulisan per jalur, bukan di akhir sesi, agar progres tidak hilang bila sesi terputus. Bila penulisan gagal (misalnya offline), UI menampilkan tombol "Simpan ulang" dan hasil tetap ada di memori sampai berhasil atau halaman ditutup.

## 7. Antarmuka dan struktur

**Rute:** `/openings` (tab Explorer dan Bukaan saya), `/repertoire` (daftar, editor, sesi latihan).

**`features/openings`**
- `components/`: `OpeningExplorer`, `MoveStatsTable` (bilah proporsi bergaya tema), `OpeningBadge` (kode ECO dan nama), `MyOpeningsTable`
- `server/openingStats.ts`: server function di atas
- `lib/eco.ts` dan `eco.test.ts`
- `index.ts`: mengekspor `identify`, `isBookPosition`, `openingAt`, `OpeningBadge`

**`features/repertoire`**
- `components/`: `LineList`, `LineEditor`, `TrainingSession`, `TrainingSummary`
- `api/lines.ts`: query dan mutasi `repertoire_lines`
- `lib/leitner.ts`, `lib/session.ts` (dan tes di sampingnya)
- `index.ts`

Papan memakai `shared/components/board`. Di HP, daftar statistik berupa bottom sheet di bawah papan. Target sentuh minimal 44px dan semua keadaan (memuat, kosong, galat) punya tampilan sendiri.

## 8. Pengujian

**`eco` (unit, memakai `eco.json` hasil build):**
- `identify` mengenali bukaan terkenal dari urutan langkahnya (nama dan kode contoh ditentukan dari data sumber saat implementasi).
- **Transposisi:** dua urutan langkah berbeda ke posisi sama menghasilkan bukaan yang sama.
- `leftTheoryPly`: game yang keluar teori di ply tertentu, game yang seluruhnya teori (`null`), dan game yang sejak ply pertama tidak dikenal.
- `isBookPosition` dan `nextMoves` untuk posisi awal dan posisi di luar data.

**Skrip build ECO:** menghasilkan berkas yang valid (skema, semua EPD punya 4 bidang, jumlah posisi dalam rentang wajar) dan deterministik antar-eksekusi.

**`leitner` (unit):** berhasil dari kotak 1 sampai 5, berhasil di kotak 5 tetap di 5, gagal dari tiap kotak kembali ke 1, `dueAt` tepat sesuai interval.

**`session` (unit):** warna putih dan hitam (langkah otomatis pertama), langkah benar semua berhasil, satu langkah salah gagal tetapi sesi berlanjut sampai akhir, "Tampilkan jawaban" dihitung gagal.

**`openingStats` (server):** FEN tidak valid dan `db` di luar enum ditolak, pengguna tanpa sesi ditolak, normalisasi dari contoh respons Lichess (fixture direkam dari respons nyata saat implementasi), dan respons 429 atau galat jaringan menghasilkan galat terkontrol, bukan crash.

**Integrasi UI ringan:** explorer jatuh ke mode tanpa statistik saat server function gagal. Menyimpan jalur dari explorer menghasilkan `repertoire_lines` dengan `moves` sama dengan `path`.

**RLS** sudah dicakup dokumen model data (jalur milik pengguna lain tidak bisa dibaca atau diubah).

## 9. Risiko dan hal yang harus diverifikasi

1. **Syarat akses Lichess opening explorer:** apakah memerlukan token, batas laju, dan ketentuan pemakaian (termasuk apakah boleh di-cache dan ditampilkan ulang). Fallback ECO lokal sudah dirancang bila akses tidak memungkinkan.
2. **Lisensi dan format data ECO** dari `lichess-org/chess-openings`, termasuk kewajiban atribusi.
3. **Ukuran nyata `eco.json`** dan waktu muat di HP. Bila terlalu besar, `next` dipisah menjadi berkas yang dimuat saat explorer dibuka.
4. **Kecukupan jalur lurus** untuk kebutuhan belajar. Bila repertoar bercabang ternyata dibutuhkan, itu perubahan skema (tabel simpul atau posisi) dan karena itu dipisah sebagai versi berikutnya, bukan ditambal.
5. **Pengalaman latihan di layar sentuh** (seret versus ketuk dua kali) perlu dicoba di HP nyata.
6. **Cakupan ECO untuk varian modern.** Bukaan yang tidak ada di ECO tidak akan bernama dan tidak berlabel Book, dan itu diterima.
7. **Statistik explorer dari sudut pandang siapa:** respons Lichess berupa jumlah menang putih, remis, dan menang hitam. Tampilan harus tetap jelas ketika pengguna menjelajah dari sudut pandang hitam.
