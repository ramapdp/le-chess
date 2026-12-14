# le-chess: Desain Arsitektur (Versi 1)

Tanggal: 2026-11-19
Status: Draf untuk ditinjau

## 1. Tujuan dan ruang lingkup

Website belajar catur multi-user, bisa dipakai di HP dan laptop (PWA, tanpa App Store).

**Termasuk versi 1**
- Impor game dari chess.com (lewat username, data publik).
- Analisis game dengan Stockfish di perangkat pengguna, termasuk label langkah (Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder).
- Belajar bukaan: opening explorer, deteksi bukaan di game pengguna, repertoar dengan latihan berulang (spaced repetition).
- Akun, sinkronisasi antar perangkat, keamanan multi-user.

**Di luar versi 1 (ditunda)**
- Coaching berbasis LLM (butuh API key dan kuota per pengguna).
- Bermain online sesama pengguna, rating, puzzle.
- Login dengan akun chess.com. API chess.com bersifat publik dan read-only, jadi koneksinya hanya lewat username.
- Sinkronisasi offline penuh untuk data pengguna.

**Prinsip**
- Ringan: komputasi berat (Stockfish) di perangkat, server hanya untuk hal yang wajib di server.
- Satu repo, deploy gratis, tanpa server yang dikelola sendiri.
- Tidak meniru nama, logo, atau tampilan chess.com.

## 2. Stack

| Lapisan | Pilihan |
|---|---|
| Framework | TanStack Start (React, TypeScript), mode SPA dulu, server functions untuk bagian server |
| Build | Vite, `vite-plugin-pwa` |
| Logika catur | `chess.js` |
| Papan | Chessground (atau react-chessboard bila integrasi React lebih sulit) |
| Engine | Stockfish lite WASM, single-thread, di Web Worker |
| Styling | Tailwind CSS (v4, token tema lewat CSS variables) |
| Komponen UI | shadcn/ui (Radix UI di bawahnya), komponen disalin ke repo dan dimiliki sendiri |
| Tema | Brutalism (lihat bagian 3A) |
| Data fetching | TanStack Query |
| Backend data dan auth | Supabase (Postgres, Auth, RLS) |
| Validasi | Zod |
| Hosting | Cloudflare Pages/Workers atau Vercel (paket gratis) |

## 3. Gambaran komponen

```
Browser / PWA (HP atau laptop)
 ├─ UI React (TanStack Router)
 │   ├─ Halaman: Impor, Daftar Game, Review Game, Opening Explorer, Repertoar
 │   └─ Papan (Chessground) + chess.js
 ├─ Web Worker: Stockfish WASM  ──> hasil eval per posisi
 ├─ Service worker: cache aset, Stockfish, data ECO
 └─ Supabase client (anon key, dibatasi RLS)
        │
        ▼
Server functions (TanStack Start, di edge/serverless)
 ├─ importChessComGames(username)  -> chess.com Published-Data API
 └─ openingStats(fen)              -> Lichess opening explorer (token disimpan di server)
        │
        ▼
Supabase: Auth + Postgres (games, game_analysis, repertoire_*)
```

Alur kepercayaan: browser tidak dipercaya. Semua akses data dibatasi RLS di database, dan semua input ke server functions divalidasi.

## 3A. Styling dan tema (Brutalism)

**Pendekatan:** Tailwind untuk utilitas, shadcn/ui untuk komponen, dan tema brutalism diterapkan lewat **token CSS** (variabel di `:root`) serta penyesuaian varian komponen. Tema tidak ditulis ulang di tiap komponen, sehingga mengubah tampilan cukup mengubah token.

**Ciri visual brutalism yang dipakai**
- Border tebal solid (2-4px) berwarna hitam atau kontras tinggi pada kartu, tombol, dan input.
- **Bayangan keras tanpa blur** (offset, misalnya `4px 4px 0 0`), bukan bayangan lembut.
- Sudut membulat dan seragam (bahasa visual "tombol fisik" ala Duolingo): `--radius-ui: 16px` untuk permukaan dan tombol, `--radius-sm: 12px` untuk kontrol kecil (input, tombol langkah), `--radius-xs: 8px` untuk penanda (label langkah). Bar progres berbentuk pil.
- Warna datar dan jenuh dengan kontras tinggi. Palet kecil: hitam, putih/krem, satu warna aksen utama, satu aksen sekunder, warna status (benar/salah/peringatan).
- Tipografi tebal dan besar: judul heavy, boleh uppercase, dengan satu font display dan satu font monospace untuk notasi langkah dan angka eval.
- Layout berbasis grid yang tegas, jarak yang konsisten, dan tanpa gradien atau efek kaca.
- **Lip hitam di bawah semua elemen:** setiap permukaan dan kontrol tampak duduk di atas halaman lewat bayangan keras tanpa blur (`0 var(--lip) 0 0`): `--lip: 5px` untuk permukaan (panel, papan, grafik, daftar, tabel ringkasan) dan tombol, `--lip-sm: 3px` untuk kontrol kecil, `--lip-xs: 2px` untuk penanda. Border tinta 3px di mana-mana (2px pada label).
- **Elemen yang bisa ditekan** (Button, tombol langkah) turun setinggi lip-nya saat ditekan dan lip-nya menghilang (seolah menempel ke papan), lalu kembali saat dilepas. Transisi singkat (`--press-ms: 75ms`) hanya pada `translate`, `box-shadow`, dan `filter`. Elemen statis (kartu, papan) tidak bergerak. Tombol nonaktif tampil sudah "tertekan": rata, tanpa lip, buram. Gerak dimatikan oleh `prefers-reduced-motion`. Catatan implementasi: Tailwind v4 memakai properti CSS `translate`, bukan `transform`, jadi transisi harus mendaftarkan `translate`.
- Interaksi lain: tanpa transisi halus yang panjang.

**Papan catur dan label langkah**
- Papan memakai dua warna petak datar dengan border tebal. Tema papan dan bidak dibuat sebagai token terpisah.
- Label langkah (Brilliant, Great, Best, Mistake, Blunder, dan seterusnya) tidak boleh bergantung pada warna saja: setiap label punya **ikon atau simbol dan teks** (misalnya `!!`, `!`, `?`, `??`) di samping warnanya.

**Dark mode:** versi 1 menyediakan satu tema terang yang konsisten, ditambah mode gelap hanya bila token sudah terdefinisi lengkap. Mode gelap dimaksudkan ikut `prefers-color-scheme`, bukan fitur terpisah.

**Aturan keterbacaan dan aksesibilitas**
- Kontras teks minimal WCAG AA, termasuk teks di atas warna aksen.
- Target sentuh minimal 44px di HP. Brutalism cocok karena elemennya memang besar.
- Fokus keyboard terlihat jelas (outline tebal bergaya tema). Fokus dan state tidak dihilangkan demi gaya.
- Hormati `prefers-reduced-motion`.

**Organisasi kode UI**
- `src/ui/components/ui/*`: komponen shadcn yang sudah disesuaikan ke tema (Button, Card, Input, Dialog, Tabs, Sheet untuk panel analisis di HP).
- `src/styles/theme.css`: semua token (warna, border, bayangan, radius, font). Satu-satunya tempat nilai tema didefinisikan.
- Komponen fitur (papan, daftar langkah, kartu bukaan) memakai komponen dasar dan token, tidak menulis nilai warna atau bayangan sendiri.

**Mobile-first:** panel analisis berupa bottom sheet di HP dan sidebar di layar lebar. Papan menyesuaikan lebar layar.

**Dampak performa:** Tailwind menghasilkan CSS kecil karena hanya kelas terpakai yang dimasukkan. shadcn/Radix hanya memuat komponen yang diimpor. Font dibatasi dua keluarga dan di-host sendiri agar bisa di-cache untuk offline.

## 4. Modul dan batas

Setiap modul punya satu tugas dan antarmuka kecil, supaya bisa dites sendiri.

| Modul | Tugas | Bergantung pada |
|---|---|---|
| `chess/classify` | Fungsi murni: dari deret eval per langkah ke label dan akurasi. Berisi konversi cp ke peluang menang dan ambang label. | tidak ada |
| `chess/engine` | Membungkus Web Worker Stockfish: `analyzePosition(fen, depth, multiPv)`, `stop()`. Satu antrean, satu worker. | Stockfish WASM |
| `chess/review` | Menjalankan analisis seluruh game lewat `engine`, mengumpulkan hasil, memanggil `classify`, mendeteksi Brilliant/Great/Miss (butuh multi-PV dan cek pengorbanan material). | `engine`, `classify`, `chess.js` |
| `openings/eco` | Data ECO sebagai JSON statis. `identify(pgn)` mengembalikan nama dan kode bukaan, serta langkah keluar dari teori. | data ECO |
| `openings/explorer` | Memanggil server function `openingStats` dan menyimpan hasilnya di cache. | server function |
| `openings/trainer` | Penjadwalan ulang repertoar. Sistem kotak Leitner sederhana (interval tetap per kotak), bukan SM-2 penuh. | tidak ada |
| `import/chesscom` | Server function: ambil arsip bulanan, parse, validasi, kembalikan daftar PGN. | chess.com API |
| `data/*` | Satu-satunya tempat yang bicara ke Supabase (games, analysis, repertoire). UI tidak memanggil Supabase langsung. | Supabase |
| `auth` | Sesi, guard rute, logout, hapus akun. | Supabase Auth |
| `ui/*` | Halaman dan komponen. Hanya memakai modul di atas lewat antarmukanya. | semua di atas |

Catatan: nama modul di tabel ini adalah nama logis. Lokasi sebenarnya di repo mengikuti struktur feature-based pada bagian 13, lengkap dengan tabel pemetaannya.

## 5. Alur data utama

**Impor game**
1. Pengguna memasukkan username chess.com.
2. UI memanggil `importChessComGames`. Server memvalidasi username, mengambil arsip, menerapkan rate limit, mengembalikan daftar game.
3. UI menyimpan game terpilih ke tabel `games` lewat `data/*`.

**Analisis game**
1. Pengguna menekan "Analisis" (tidak otomatis).
2. `review` memutar tiap posisi lewat `engine` (depth bawaan 14, bisa dinaikkan).
3. `classify` menghasilkan label dan akurasi. Hasilnya disimpan ke `game_analysis`.
4. Membuka game yang sudah dianalisis hanya membaca hasil tersimpan, tidak menghitung ulang.
5. Engine dihentikan ketika aplikasi masuk background.

**Belajar bukaan**
1. Explorer: posisi (FEN) -> `openingStats` -> langkah populer dan statistik. Bila gagal, jatuh ke ECO lokal.
2. Deteksi bukaan: `eco.identify` pada tiap game, disimpan di `games.opening`.
3. Repertoar: pengguna menyimpan jalur. `trainer` menentukan jalur yang jatuh tempo, pengguna memainkan langkahnya, hasil benar atau salah menggeser kotak Leitner.

## 6. Model data

Semua tabel punya `user_id uuid references auth.users` dan RLS aktif.

- `games`: `id`, `user_id`, `source` (chesscom/pgn), `external_id`, `pgn`, `white`, `black`, `result`, `played_at`, `time_class`, `opening_eco`, `opening_name`. Unik pada (`user_id`, `source`, `external_id`) agar impor tidak ganda.
- `game_analysis`: `game_id` (PK, FK), `user_id`, `depth`, `engine_version`, `moves jsonb` (eval, label per ply), `accuracy_white`, `accuracy_black`, `created_at`.
- `repertoire_lines`: `id`, `user_id`, `color`, `name`, `moves` (UCI berurutan), serta status latihan Leitner (`box` 1-5, `due_at`, `last_result`, `last_reviewed_at`). Progres dan jalur digabung karena relasinya satu-satu.
- `profiles`: `id` (= `auth.users.id`), `chesscom_username`. Dibuat otomatis lewat trigger.

Skema SQL lengkap, RLS, batas penggunaan, dan rencana pengujian ada di `2026-11-19-data-model-design.md`.

Kebijakan RLS: `select/insert/update/delete` hanya bila `user_id = auth.uid()`. `game_analysis.user_id` diverifikasi sama dengan pemilik `games.user_id` lewat kebijakan.

## 7. Keamanan

1. **Auth:** Supabase Auth (magic link atau Google). Tidak menyimpan password sendiri.
2. **RLS** di semua tabel adalah pertahanan utama. Dites dengan dua akun berbeda.
3. **Rahasia hanya di server:** service-role key dan token Lichess ada di environment variable platform. Browser hanya memegang anon key.
4. **Validasi input** (Zod) pada semua server function: format username, ukuran dan struktur PGN, batas jumlah game per impor. PGN dianggap tidak tepercaya dan diparse oleh `chess.js` dengan batas ukuran.
5. **Rate limiting** per pengguna dan per IP pada server functions yang memanggil layanan luar. Cache respons chess.com dan explorer untuk menghemat kuota dan menghormati batas pihak ketiga.
6. **Header dan CSP** ketat. Stockfish WASM memerlukan `wasm-unsafe-eval` dan worker dari asal sendiri. Izin ini ditulis eksplisit, tidak melonggarkan `script-src` secara umum.
7. **Tidak ada data sensitif:** hanya username chess.com dan game publik. Tidak ada kredensial chess.com.
8. **Privasi:** pengguna bisa menghapus akun dan semua datanya (cascade delete).
9. **Output UI:** semua teks dari pengguna dan PGN (nama pemain, komentar) di-escape. Tidak memakai `dangerouslySetInnerHTML` untuk data pengguna.

## 8. PWA dan offline

- Dapat di-install di iOS (Safari, Add to Home Screen) dan Android. Memerlukan HTTPS, yang disediakan hosting.
- Service worker meng-cache: aset aplikasi, Stockfish WASM, dan JSON ECO.
- **Offline yang didukung:** papan, analisis posisi dengan engine, deteksi bukaan, membaca game dan analisis yang sudah dimuat.
- **Butuh koneksi:** login, impor game, menyimpan atau menyinkronkan data, opening explorer statistik.
- Hemat baterai: analisis hanya atas permintaan pengguna, depth bawaan rendah di mobile, engine berhenti saat background, tanpa polling.

## 9. Deploy dan lingkungan

- Satu repo GitHub terhubung ke Cloudflare Pages atau Vercel. Push ke `main` memicu build dan deploy.
- Environment variable: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server saja), `LICHESS_TOKEN` (server saja).
- Skema database dikelola sebagai migrasi SQL di repo (`supabase/migrations`).
- Catatan: proyek Supabase gratis dijeda otomatis setelah sekitar seminggu tanpa aktivitas.
- Bila memakai Cloudflare, server functions berjalan di runtime Workers, jadi tidak memakai API khusus Node.

## 10. Penanganan error

- chess.com atau Lichess tidak tersedia atau kena batas: tampilkan pesan jelas, coba lagi dengan jeda, explorer turun ke ECO lokal.
- Username tidak ditemukan atau tidak punya game: pesan khusus, bukan error umum.
- Analisis terhenti di tengah: hasil parsial tidak disimpan, pengguna bisa mengulang. Tidak ada data setengah jadi di database.
- Penyimpanan gagal: hasil tetap tampil di sesi dan ada tombol coba simpan lagi.
- Sesi kedaluwarsa: arahkan ke login dan kembali ke halaman semula.

## 11. Pengujian

- **`chess/classify`:** unit test untuk konversi cp ke peluang menang, batas tiap label, dan kasus mate. Ini inti logika dan murni, jadi tes paling bernilai.
- **`openings/eco` dan `trainer`:** unit test untuk identifikasi bukaan dan perpindahan kotak Leitner.
- **`import/chesscom`:** tes parser dengan contoh respons arsip nyata (dan kasus rusak).
- **RLS:** tes integrasi dengan dua pengguna: pengguna A tidak bisa membaca atau mengubah data pengguna B.
- **Engine:** tes asap di browser bahwa worker memuat dan mengembalikan eval untuk posisi awal.
- Label Great, Brilliant, dan Miss bersifat heuristik, diuji dengan sekumpulan posisi contoh yang diketahui, bukan dibandingkan persis dengan chess.com.

## 12. Risiko dan hal yang harus diverifikasi sebelum implementasi

Ini bukan bagian yang belum diputuskan, melainkan pemeriksaan fakta di tahap perencanaan:

1. **Status dan cara deploy TanStack Start versi terbaru** di target hosting yang dipilih.
2. **CORS chess.com Published-Data API.** Rancangan ini memanggilnya dari server function sehingga tidak bergantung pada CORS. Jika ternyata aman dipanggil dari browser, server function bisa dilewati untuk impor.
3. **Syarat akses Lichess opening explorer** (apakah memerlukan token dan berapa batasnya). Fallback ke ECO lokal sudah dirancang.
4. **Chessground dengan React:** apakah dibungkus sendiri atau memakai pembungkus yang sudah ada. Jika sulit, pakai react-chessboard.
5. **Kinerja Stockfish lite di iOS Safari** pada depth bawaan, termasuk batasan multi-thread. Versi pertama single-thread.
6. **Kompatibilitas shadcn/ui dengan TanStack Start dan Tailwind v4** (cara inisialisasi dan konfigurasi path), serta kontras palet brutalism terhadap WCAG AA.
7. **Heuristik Brilliant/Great/Miss** memerlukan multi-PV dan perbandingan material. Akurasinya perlu dikalibrasi dengan contoh posisi.

## 13. Struktur repo (feature-based)

Kode dikelompokkan **per fitur**, bukan per jenis file. Semua yang berkaitan dengan satu fitur (komponen, hook, akses data, server function, tes) berada di satu folder, sehingga fitur bisa dipahami, diubah, atau dihapus tanpa menyentuh bagian lain.

```
src/
  app/                          # bootstrap: provider, router, query client, layout root
  routes/                       # tipis: hanya merakit fitur menjadi halaman (TanStack Router)
    index.tsx
    games.tsx
    games.$id.tsx               # review game
    openings.tsx
    repertoire.tsx
    login.tsx
  features/
    auth/
      components/               # form login, guard rute, menu akun
      api/                      # sesi, logout, hapus akun
      index.ts                  # API publik fitur
    game-import/
      components/               # form username, daftar hasil impor
      server/                   # importChessComGames (server function) + validasi Zod
      api/                      # simpan game ke Supabase
      lib/                      # parser arsip chess.com
      index.ts
    games/                      # perpustakaan game milik pengguna
      components/               # daftar, filter, kartu game
      api/                      # query/mutasi tabel games
      index.ts
    game-review/
      components/               # panel analisis, daftar langkah, grafik eval, bottom sheet
      hooks/                    # useGameReview (kontrol mulai/berhenti analisis)
      api/                      # simpan/baca game_analysis
      lib/
        classify.ts             # fungsi murni: cp -> win%, label, akurasi
        review.ts               # orkestrasi analisis, Brilliant/Great/Miss
      index.ts
    openings/
      components/               # explorer, kartu bukaan
      server/                   # openingStats (token Lichess di server)
      lib/eco.ts                # identifikasi bukaan dari data ECO
      index.ts
    repertoire/
      components/               # editor jalur, sesi latihan
      api/                      # tabel repertoire_lines
      lib/leitner.ts            # penjadwalan ulang (fungsi murni)
      index.ts
  shared/
    components/
      ui/                       # komponen shadcn bertema brutalism (Button, Card, Dialog, ...)
      board/                    # papan Chessground, dipakai review, explorer, repertoire
    engine/                     # pembungkus Web Worker Stockfish (satu worker, satu antrean)
    lib/                        # klien Supabase, util umum, rate limit, helper env
    hooks/
    types/                      # tipe domain bersama (Game, MoveLabel, dll.)
  styles/
    theme.css                   # token tema brutalism
public/                         # Stockfish WASM, JSON ECO, font
supabase/migrations/            # skema SQL + kebijakan RLS
docs/superpowers/specs/
```

**Aturan batas (agar tetap rapi seiring bertambahnya kode)**
1. **Arah dependensi satu arah:** `routes` -> `features` -> `shared`. `shared` tidak boleh mengimpor dari `features`, dan `features` tidak boleh mengimpor dari `routes`.
2. **Fitur tidak mengimpor internal fitur lain.** Impor lintas fitur hanya lewat `index.ts` (API publik) fitur tersebut. Contoh: `game-review` boleh memakai `openings` untuk label Book, tetapi hanya lewat `openings/index.ts`. Aturan ini ditegakkan dengan lint (`no-restricted-imports` atau `eslint-plugin-boundaries`).
3. **`routes/` tipis:** berisi perakitan dan pengambilan data tingkat halaman saja, tanpa logika bisnis.
4. **Akses Supabase hanya di folder `api/` tiap fitur** (dan klien di `shared/lib`). Komponen tidak memanggil Supabase langsung.
5. **Logika murni dipisah di `lib/`** (`classify`, `leitner`, `eco`, parser) tanpa dependensi React atau jaringan, sehingga mudah dites.
6. **Kode masuk `shared/` hanya bila dipakai oleh dua fitur atau lebih.** Dipakai satu fitur, tetap di fitur itu. Ini mencegah `shared/` menjadi tempat sampah.
7. **Tes diletakkan berdampingan** dengan kodenya (`classify.test.ts` di samping `classify.ts`). Tes RLS ada di `supabase/` bersama migrasinya.
8. **Penamaan:** folder `kebab-case`, komponen `PascalCase.tsx`, modul lain `camelCase.ts`. Satu komponen utama per file.
9. **Alias impor** `@/` menunjuk ke `src/`, tanpa jalur relatif yang panjang (`../../../`).

**Pemetaan dari modul di bagian 4**

| Modul (bagian 4) | Lokasi |
|---|---|
| `chess/classify`, `chess/review` | `features/game-review/lib/` |
| `chess/engine` | `shared/engine/` |
| `openings/eco`, `openings/explorer` | `features/openings/` |
| `openings/trainer` | `features/repertoire/lib/leitner.ts` |
| `import/chesscom` | `features/game-import/` |
| `data/*` | folder `api/` di tiap fitur + klien di `shared/lib/` |
| `auth` | `features/auth/` |
| `ui/*` | `shared/components/` dan `components/` di tiap fitur |
