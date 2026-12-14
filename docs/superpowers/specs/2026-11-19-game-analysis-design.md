# le-chess: Fitur Analisis Game dan Label Langkah (Versi 1)

Tanggal: 2026-11-19
Status: Draf untuk ditinjau
Dokumen terkait: `2026-11-19-architecture-design.md`, `2026-11-19-data-model-design.md`

## 1. Tujuan dan batas

Pengguna membuka game yang sudah diimpor, menekan **Analisis**, lalu mendapat:
- evaluasi tiap posisi dan grafik evaluasi game,
- label tiap langkah (Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder),
- akurasi tiap pemain,
- langkah terbaik engine di setiap posisi, dan daftar momen kunci.

**Di luar cakupan:** penjelasan teks "kenapa langkah ini salah" (coaching LLM, ditunda), analisis posisi bebas di papan kosong, dan kesamaan persis dengan chess.com. Label Great, Brilliant, dan Miss adalah heuristik buatan sendiri (lihat bagian 5 dan 9).

Fitur ini berada di `features/game-review`, memakai `shared/engine` dan `shared/components/board`, serta `openings` (hanya lewat `index.ts`) untuk deteksi Book.

## 2. Engine (`shared/engine`)

Pembungkus Web Worker di atas Stockfish lite (WASM, single-thread). UI dan logika review tidak pernah bicara UCI langsung.

```ts
type MoveEval = { cp: number } | { mate: number }        // selalu dari sudut pandang PUTIH

type PositionEval = {
  fen: string
  lines: { eval: MoveEval; pv: string[] }[]              // lines[0] = terbaik; pv dalam UCI
}

interface Engine {
  analyze(opts: { fen: string; depth: number; multiPv: 1 | 2 }): Promise<PositionEval>
  stop(): void           // hentikan analisis berjalan, promise ditolak dengan AbortError
  dispose(): void        // matikan worker
}
```

### 2.1 Pilihan engine

Pengguna dapat memilih engine saat menekan Analisis. Stockfish lite adalah bawaan. Engine lain didaftarkan di satu registri, tanpa mengubah `review.ts` atau `classify.ts`.

```ts
type EngineInfo = {
  id: string                 // 'stockfish-lite-17', dst. Disimpan di game_analysis.engine
  label: string              // nama di UI
  multiPv: boolean           // mendukung 2 garis (syarat label Great)
  loader: () => Promise<Engine>   // dimuat malas, hanya saat dipilih
}
const ENGINES: EngineInfo[]  // shared/engine/registry.ts
```

Versi 1 hanya mendaftarkan **Stockfish lite**. Pilihan engine di UI baru tampil bila registri berisi lebih dari satu engine, jadi di v1 pemilih disembunyikan. **Lc0 adalah kandidat v2**, menunggu prototipe (lihat risiko 7). Alasannya: build browser yang ada (lczero-wasm) memakai CPU dan hanya mencapai beberapa node per detik, jaringan terkecil yang direkomendasikan berukuran 37 MB (81 MB sebagai ONNX), dan dukungan multi-PV di browser tidak terdokumentasi. Aturan di bawah berlaku saat engine kedua ditambahkan.

Aturan:
- **Lc0 (v2):** jaringannya menghasilkan WDL dan Q (-1..1), bukan centipawan. Bila adaptor bisa mengambil WDL, win% dipakai langsung. Bila tidak, Q dikonversi ke `cp` dengan rumus di `config.ts`. `mate` hanya dilaporkan bila engine memberikannya. Bila `multiPv: 2` tidak tersedia di build yang dipakai, flag `multiPv` diset `false` dan Great dinonaktifkan. Lc0 hanya ditawarkan di perangkat yang mendukung backend-nya (WebGPU atau yang setara). Di perangkat lain opsinya dinonaktifkan dengan keterangan alasannya, dan Stockfish tetap bisa dipakai.
- **Kontrak sama untuk semua engine:** `analyze` mengembalikan `PositionEval` dari sudut pandang putih, dengan `cp` atau `mate`. Adaptor tiap engine bertanggung jawab menerjemahkan keluarannya ke bentuk ini.
- **Dimuat malas.** Berkas WASM atau bobot engine non-bawaan hanya diunduh saat dipilih, lalu di-cache oleh service worker.
- **Engine tanpa `multiPv`** tetap bisa dipakai, tetapi label Great dinonaktifkan (butuh selisih pv1-pv2). Brilliant dan Miss tetap berjalan.
- **Ambang label per engine.** Ambang di bagian 4.3 dikalibrasi untuk Stockfish. Skala `cp` engine lain bisa berbeda, jadi `config.ts` menyimpan satu set ambang per `id`, dengan Stockfish sebagai cadangan. Engine baru dianggap eksperimental sampai dikalibrasi (bagian 9).
- **Satu hasil per game.** Analisis ulang dengan engine lain menimpa baris `game_analysis` (kolom `engine` mencatat engine terakhir). UI meminta konfirmasi sebelum menimpa. Menyimpan beberapa hasil per game (perbandingan antar engine) ditunda, karena butuh mengubah kunci utama menjadi `(game_id, engine)`.
- **Pilihan terakhir** disimpan di `localStorage`, seperti depth.

Aturan perilaku:
- **Satu analisis pada satu waktu.** Panggilan baru saat ada yang berjalan masuk antrean atau ditolak, tidak pernah berjalan paralel.
- **Normalisasi sudut pandang.** Stockfish melaporkan skor dari sisi yang sedang jalan. Pembungkus mengubahnya ke sudut pandang putih sebelum mengembalikan hasil.
- **Pengaturan ringan:** `Threads=1`, `Hash` kecil (16 MB di perangkat sentuh, 32 MB di desktop) agar aman di iOS.
- **Ketahanan:** worker yang gagal dimuat, tidak menjawab dalam batas waktu, atau crash menolak promise dengan error yang jelas, lalu dibuat ulang pada panggilan berikutnya.
- **Terminal tidak dikirim ke engine** (lihat bagian 4.5).

## 3. Alur analisis game (`review.ts`)

Game dengan N ply menghasilkan N+1 posisi (posisi awal dan posisi setelah tiap ply). **Tiap posisi dianalisis satu kali** dengan `multiPv: 2`. Hasil posisi `k` dipakai dua kali: sebagai "setelah langkah k" dan "sebelum langkah k+1".

```
posisi 0 ──ply 1──> posisi 1 ──ply 2──> posisi 2 ...
   eval0               eval1               eval2
        └─ langkah 1 memakai (eval0, eval1)
                     └─ langkah 2 memakai (eval1, eval2)
```

1. Parse PGN dengan `chess.js`, bangun daftar FEN dan langkah (SAN, UCI).
2. Untuk tiap posisi non-terminal, panggil `engine.analyze` (depth bawaan di bagian 7).
3. Kirim kumpulan hasil ke `classifyGame` (fungsi murni, bagian 4-5) untuk mendapat `AnalyzedMove[]` dan akurasi.
4. Setelah **seluruh** posisi selesai, simpan lewat `upsert` ke `game_analysis` (skema di dokumen model data). Analisis yang dibatalkan atau gagal tidak menulis apa pun.

Progres dilaporkan sebagai `posisi selesai / total` ke UI. Pembatalan memanggil `engine.stop()`.

## 4. Matematika klasifikasi (`classify.ts`, fungsi murni)

### 4.1 Evaluasi ke peluang menang

Untuk evaluasi putih `e`:

```
cp   : winPct = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
mate : winPct = 100 bila mate > 0 (putih mat), 0 bila mate < 0
```

Untuk pemain yang melangkah (`mover`): `moverWin = winPct` bila putih, `100 - winPct` bila hitam.

### 4.2 Kehilangan peluang menang

```
loss = max(0, moverWin(sebelum) - moverWin(sesudah))
```

`sebelum` adalah `lines[0].eval` dari posisi `k-1`, `sesudah` adalah `lines[0].eval` dari posisi `k`.

### 4.3 Label dasar

| Kondisi | Label |
|---|---|
| langkah yang dimainkan = langkah terbaik engine (`lines[0].pv[0]` posisi `k-1`) | `best` |
| `loss ≤ 2` | `excellent` |
| `loss ≤ 5` | `good` |
| `loss ≤ 10` | `inaccuracy` |
| `loss ≤ 20` | `mistake` |
| `loss > 20` | `blunder` |

Semua ambang ada di satu objek konfigurasi (`config.ts`) agar mudah dikalibrasi.

### 4.4 Akurasi

Per langkah: `acc = clamp(103.1668 * exp(-0.04354 * loss) - 3.1669, 0, 100)`.
Per pemain: rata-rata dari **rata-rata aritmetika** dan **rata-rata harmonik** seluruh `acc` langkah non-Book pemain itu. Rata-rata harmonik membuat satu blunder besar tetap menurunkan skor. Nilai disimpan dengan satu desimal.

### 4.5 Kasus tepi

- **Posisi terminal** tidak dianalisis engine: mat memberi `winPct` 100 untuk pemenang, pat atau remis memberi `cp: 0`. Langkah yang menghasilkan mat selalu berlabel `best`.
- **Hanya satu langkah legal** pada posisi itu: label `best` tanpa memandang eval.
- **Eval `mate`**: dikonversi seperti di 4.1. Dari "menang" ke "kalah" langsung menghasilkan `loss` besar sehingga `blunder`.
- **Posisi sudah menentukan** (peluang menang mendekati 0 atau 100): `loss` kecil sehingga label tidak menjadi blunder. Ini perilaku yang diinginkan dan mirip chess.com.

## 5. Label khusus (heuristik)

Urutan penentuan label per langkah, berhenti pada yang pertama cocok:

1. **Book:** posisi setelah langkah ada di data ECO (`openings.isBookPosition(epd)`), **dan** semua langkah sebelumnya juga Book. Begitu keluar dari teori, tidak kembali ke Book. Langkah Book tidak dihitung dalam akurasi.
2. **Hanya satu langkah legal:** `best`.
3. **Label dasar** (4.3) dihitung dulu.
4. **Brilliant**, bila **semua** terpenuhi:
   - `loss ≤ 2` (terbaik atau hampir terbaik),
   - **pengorbanan material** terdeteksi (di bawah),
   - `moverWin(sebelum) < 90`: pemain belum menang telak,
   - `moverWin(sesudah) ≥ 45`: posisi setelah pengorbanan tidak lebih buruk dari sekitar seimbang.
5. **Great**, bila **semua** terpenuhi (dan bukan Brilliant):
   - langkah yang dimainkan = langkah terbaik engine,
   - selisih `moverWin(pv1) - moverWin(pv2) ≥ 15` pada posisi sebelum langkah ("satu-satunya langkah bagus"),
   - bukan sekadar recapture: langkah sebelumnya oleh lawan bukan penangkapan di petak yang sama dengan penangkapan langkah ini.
6. **Miss**: mengganti label dasar `inaccuracy` atau `mistake` bila:
   - label lawan pada ply sebelumnya adalah `mistake` atau `blunder`, dan
   - `moverWin(sebelum) ≥ 65`, yaitu pemain memang punya keunggulan yang bisa dimanfaatkan.

   `blunder` tidak diganti Miss.
7. Selain itu, label dasar berlaku.

**Deteksi pengorbanan material.** Pakai garis utama engine (`pv`) dari posisi setelah langkah:
1. Ambil `pv` itu, potong hingga paling banyak 6 ply, dan buang ply terakhir bila jumlahnya ganjil (agar diakhiri langkah pemain).
2. Mainkan garis itu dengan `chess.js` dari posisi setelah langkah.
3. Hitung **selisih material** (P=1, N=3, B=3, R=5, Q=9; milik pemain dikurangi milik lawan) pada posisi akhir garis dan pada posisi sebelum langkah. Selisih, bukan material pemain saja, supaya pertukaran seimbang (kita kehilangan 3, lawan juga kehilangan 3) tidak dihitung sebagai pengorbanan.
4. Pengorbanan bila `selisih_sebelum - selisih_akhir ≥ 3`.

Bila `pv` kurang dari 2 ply, tidak dianggap pengorbanan.

**Prinsip kalibrasi:** lebih baik **jarang** memberi Brilliant dan Great daripada sering salah. Presisi lebih penting daripada recall untuk dua label itu.

## 6. Parameter yang bisa disetel (`config.ts`)

| Parameter | Nilai awal |
|---|---|
| Ambang `excellent / good / inaccuracy / mistake` | 2 / 5 / 10 / 20 |
| Koefisien win% | 0.00368208 |
| Koefisien akurasi | 103.1668, 0.04354, 3.1669 |
| Great: selisih pv1-pv2 | 15 |
| Brilliant: batas menang telak sebelum | 90 |
| Brilliant: batas minimal sesudah | 45 |
| Brilliant: defisit material | 3 |
| Miss: keunggulan minimal sebelum | 65 |
| Panjang maksimal garis cek pengorbanan | 6 ply |
| Depth bawaan | 14 desktop, 12 perangkat sentuh |

Semua dikumpulkan di satu berkas supaya kalibrasi tidak menyentuh logika.

## 7. Performa dan baterai

- **Mulai hanya atas permintaan:** tombol Analisis. Tidak ada analisis otomatis.
- **Depth bawaan** 14 di desktop dan 12 di perangkat sentuh (`matchMedia('(pointer: coarse)')`), bisa diubah pengguna di pengaturan dan disimpan di `localStorage`.
- **Jeda otomatis** saat tab disembunyikan (`visibilitychange`), lanjut saat kembali. Bila halaman ditutup, hasil parsial hilang (tidak disimpan).
- **Analisis sekali, simpan hasilnya.** Membuka game yang sudah dianalisis hanya membaca `game_analysis`.
- **Tanpa blokir UI:** semua komputasi engine di Web Worker. Logika klasifikasi ringan dan berjalan di thread utama setelah semua posisi selesai.
- **Perkiraan waktu** untuk game 40 langkah (80 ply) pada depth 12-14: beberapa puluh detik hingga sekitar semenit di HP modern. Ini perkiraan kasar yang harus diukur (bagian 10).

## 8. Antarmuka (`features/game-review/components`)

**Keadaan halaman:** belum dianalisis (tombol Analisis, pilihan engine, dan pilihan depth), sedang dianalisis (progres dan tombol Batal), selesai, dan galat (pesan dan tombol coba lagi).

**Komponen:**
- **Papan** dengan navigasi (awal, mundur, maju, akhir), tombol panah keyboard, dan panah langkah terbaik engine.
- **Daftar langkah** dengan simbol label di tiap langkah, langkah aktif disorot.
- **Bilah evaluasi** dan **grafik evaluasi** (SVG sederhana berbasis win%, tanpa pustaka grafik) yang bisa disentuh untuk melompat ke ply.
- **Ringkasan:** akurasi kedua pemain dan jumlah tiap label per pemain (dihitung dari `moves`, tidak disimpan terpisah).
- **Momen kunci:** daftar Blunder, Mistake, dan Miss yang bisa ditekan untuk melompat.

**Simbol label** (tidak bergantung warna saja, sesuai aturan aksesibilitas tema):

| Label | Simbol |
|---|---|
| Brilliant | `!!` |
| Great | `!` |
| Best | `★` |
| Excellent | `✓` |
| Good | `·` |
| Book | `B` |
| Inaccuracy | `?!` |
| Mistake | `?` |
| Miss | `✕` |
| Blunder | `??` |

**Tata letak:** di HP, papan di atas dan panel (tab Langkah dan Ringkasan) sebagai bottom sheet. Di layar lebar, panel berada di samping papan.

## 9. Pengujian

**Unit test (`classify`, fungsi murni, paling bernilai):**
- Konversi win%: `cp 0 → 50`, `cp` besar positif mendekati 100, simetri `cp` dan `-cp`, `mate` memberi 100 atau 0.
- Batas tiap ambang label pada nilai tepat dan sedikit di atas atau di bawahnya.
- Perspektif: kasus yang sama dengan putih dan hitam memberi `loss` sama.
- Akurasi: `loss 0 ≈ 100`, turun monoton, rata-rata harmonik lebih rendah dari aritmetika bila ada outlier.
- Kasus tepi: langkah legal tunggal, langkah mat, remis, eval `mate` ke `mate`.
- Brilliant, Great, dan Miss dengan `PositionEval` rekaan yang dibuat agar tiap syarat bisa dinyalakan dan dimatikan satu per satu (termasuk kasus recapture dan "sudah menang telak").
- Deteksi pengorbanan: kasus pengorbanan nyata, pertukaran seimbang, dan `pv` terlalu pendek.

**Uji asap engine (di browser):** worker memuat, `analyze` pada posisi awal mengembalikan `lines[0].eval` mendekati seimbang dan `pv` tidak kosong. Pembatalan menolak promise dengan `AbortError`.

**Uji integrasi review:** game pendek dengan engine sungguhan menghasilkan `AnalyzedMove[]` berpanjang sama dengan jumlah ply, dan tidak ada tulisan ke database bila dibatalkan.

**Kalibrasi (manual, sekali saat implementasi):** analisis sekitar 20 game nyata, bandingkan label dengan chess.com. Tujuannya sebagian besar label dasar sama dan Brilliant/Great hampir tidak pernah salah. Selisih disetel lewat `config.ts`, bukan lewat perubahan logika. Posisi contoh yang terbukti (misalnya pengorbanan ratu klasik) ditentukan dengan menjalankan engine saat implementasi, lalu dijadikan fixture.

## 10. Risiko dan hal yang harus diverifikasi

1. **Lisensi Stockfish (GPLv3).** Menyajikan WASM Stockfish ke pengguna berarti mendistribusikannya. Perlu memastikan kewajiban (menyertakan teks lisensi, menyediakan tautan ke sumber, dan implikasinya bagi kode aplikasi bila engine dianggap bagian dari karya yang sama). Berjalan sebagai worker terpisah berkomunikasi lewat UCI biasanya diperlakukan sebagai program terpisah, tetapi ini harus diperiksa sebelum rilis publik. Ini bukan nasihat hukum.
2. **Pilihan paket Stockfish WASM:** versi lite single-thread, ukuran berkas, cara memuatnya dari asal sendiri, dan kompatibilitas dengan CSP (`wasm-unsafe-eval`).
3. **Waktu dan suhu nyata di iOS dan Android kelas menengah** pada depth 12-14 dengan `multiPv: 2`. Bila terlalu lambat, turunkan depth bawaan atau pakai `multiPv: 1` kecuali untuk posisi yang butuh uji Great.
4. **Kualitas heuristik Brilliant, Great, dan Miss** perlu dikalibrasi (bagian 9). Rumus chess.com tertutup, jadi hasil tidak akan identik.
5. **Kelengkapan data ECO** sebagai penentu Book: bukaan yang tidak ada di ECO tidak pernah berlabel Book, dan itu diterima.
6. **Memori worker di iOS Safari** pada `Hash` yang dipilih, termasuk perilaku saat tab masuk latar belakang.
7. **Lc0 di browser (ditunda ke v2).** Hasil riset 2026-12-14:
   - **Build yang ada:** `lczero-wasm` (GPL-3.0, aktif, bukan proyek resmi Lc0) berupa Web Worker UCI dengan backend CPU. README-nya menyebut lambat, "beberapa node per detik", cocok untuk demo. Proyek berbasis ONNX Runtime Web dengan WebGPU (`play-lc0`, `0x88`) ada, tetapi dibuat untuk bermain, bukan analisis, dan `play-lc0` tidak punya lisensi di repo.
   - **Multi-PV:** tidak terdokumentasi untuk build browser. Anggap Great tidak tersedia untuk Lc0.
   - **Header lintas-asal:** `lczero-wasm` multi-thread dan butuh `Cross-Origin-Opener-Policy` dan `Cross-Origin-Embedder-Policy`. Ini tidak direncanakan di dokumen arsitektur dan bisa mengganggu embed pihak ketiga.
   - **Ukuran:** 37 MB (81 MB ONNX) untuk jaringan terkecil yang direkomendasikan, 150-380 MB untuk yang kuat.
   - **Lisensi:** kode Lc0 GPL-3.0. Lisensi bobot jaringan belum ditemukan pernyataan resminya, cek di lczero.org.
   - **Belum diketahui:** waktu analisis satu game 80 ply dengan WebGPU di HP nyata.
   - **Syarat masuk v2:** prototipe kecil yang mengukur waktu satu game di HP nyata, dan keputusan soal header lintas-asal dan lisensi bobot. Stockfish tetap bawaan. Rancangan registri tidak berubah.
8. **Jumlah ply dan ukuran `moves` JSON** untuk game panjang (batas 600 ply dan 200 KB di skema).
