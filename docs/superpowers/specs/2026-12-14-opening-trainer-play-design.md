# Lanjut Bermain Setelah Jalur Bukaan: Desain

Tanggal: 2026-12-14. Lanjutan dari `2026-12-14-opening-trainer-design.md` (slice 2). Slice ini menambah fase kedua pada `/latihan`: setelah jalur ECO selesai, pengguna meneruskan game melawan Stockfish sampai akhir, dengan coach menilai tiap langkahnya.

## 1. Tujuan dan batas

**Masalah:** sesi latihan berhenti saat jalur ECO habis (rata-rata sekitar 10 ply), jadi pengguna tidak bisa berlatih sampai middlegame dan endgame dengan bukaan yang dipilih.

**Dalam cakupan**
- Tombol **Lanjut bermain** di layar akhir latihan, dengan pilihan level lawan: Mudah, Sedang, Kuat.
- Game berlanjut dari posisi akhir jalur; pengguna tetap memegang warna yang sama.
- Coach menilai setiap langkah pengguna dengan Stockfish (label Best, Excellent, Good, Inaccuracy, Mistake, Blunder), plus **Petunjuk** (dua tingkat), **Ulangi langkah**, dan **Menyerah**.
- Akhir game: skakmat, pat, material tak cukup, tiga kali pengulangan, aturan 50 langkah, atau menyerah. Ringkasan berisi hasil, hitungan label, dan PGN.
- Tombol "Salin PGN & buka Review".

**Di luar cakupan (ditunda)**
- Pembatas kekuatan sungguhan lewat UCI `Skill Level` (butuh perubahan `stockfish.ts`).
- Mengirim PGN langsung ke kolom Review (butuh state di URL atau penyimpanan sementara di fitur Review).
- Promosi bawah (selalu ke ratu), tawaran remis, membatalkan lebih dari satu pasang langkah, menyimpan game yang sedang berjalan, jam permainan.
- Label Brilliant dan Great (butuh konteks seluruh game; hanya label dasar yang dihitung).

## 2. Alur pengguna

1. Layar akhir latihan (sudah ada) mendapat pemilih **level** (Mudah, Sedang, Kuat; bawaan Sedang) dan tombol **Lanjut bermain**. Tombol hanya muncul bila game belum berakhir di posisi itu (jalur yang berakhir dengan skakmat tidak punya kelanjutan).
2. **Fase main** (tetap di `/latihan?line=<id>&color=<w|b>`; fase tidak ada di URL, jadi memuat ulang mengembalikan ke awal jalur). Papan interaktif yang sama. Panel coach menampilkan nama bukaan yang tercapai, giliran, pesan terbaru, dan label langkah terakhir pengguna.
3. Tiap langkah pengguna: papan dikunci, coach menilai, label tampil, lalu lawan membalas (jeda tampilan minimal 400 ms agar tidak terasa melompat), lalu papan terbuka lagi.
4. **Petunjuk** tingkat 1 menyorot petak asal langkah terbaik, tingkat 2 menggambar panahnya. Petunjuk tidak mengubah label langkah.
5. **Ulangi langkah** (aktif hanya saat giliran pengguna dan pengguna sudah melangkah minimal sekali dalam fase main): membatalkan langkah pengguna terakhir beserta balasan lawan, dan menghapus labelnya.
6. **Menyerah** mengakhiri game sebagai kalah.
7. **Ringkasan akhir:** hasil, hitungan tiap label, PGN lengkap dari awal (jalur ECO dan fase main) dalam kotak teks hanya-baca, tombol **Salin PGN & buka Review** (menyalin lalu membuka `/review`; bila clipboard ditolak, kotak teks tetap ada untuk disalin manual dan pesan menjelaskannya), **Main lagi** (kembali ke awal jalur), dan **Pilih bukaan lain**.

## 3. Modul murni `lib/play.ts`

```ts
type Level = 'mudah' | 'sedang' | 'kuat'
const LEVELS: Record<Level, { pickSecond: number; maxLoss: number }>
// kuat: 0 / 0, sedang: 0.25 / 10, mudah: 0.5 / 25   (maxLoss dalam poin persen peluang menang)

pickMove(lines: { uci: string; eval: MoveEval }[], level: Level, color: Color, rng: () => number): string
```
- Hanya satu baris (satu langkah legal): pakai baris itu.
- Baris kedua dipilih bila `rng() < pickSecond` dan `moveLoss(lines[0].eval, lines[1].eval, color) <= maxLoss`; selain itu baris pertama. Batas kerugian mencegah level rendah membuang skakmat atau materi besar secara cuma-cuma.
- `rng` disuntikkan (bawaan `Math.random`) agar tes deterministik.

```ts
type GameEnd = { result: 'menang' | 'kalah' | 'remis'; reason: 'skakmat' | 'pat' | 'material' | 'pengulangan' | 'lima-puluh' | 'menyerah' }
gameStatus(moves: string[], userColor: Color, startFen?: string): GameEnd | null
tally(labels: MoveLabel[]): Record<MoveLabel, number>
pgnOf(moves: string[], end: GameEnd | null, userColor: Color): string
```
- `gameStatus` memutar ulang semua langkah dari awal (agar pengulangan dan aturan 50 langkah akurat) dan mengembalikan `null` bila game berjalan. "Menyerah" bukan hasil papan: ditangani sebagai `{result:'kalah', reason:'menyerah'}` oleh pemanggil.
- `pgnOf` memberi header `Result` (`1-0`, `0-1`, `1/2-1/2`, atau `*` bila `end` null) dan nama pemain generik ("Kamu" dan "Stockfish").

## 4. Perubahan `evaluate.ts`

Logika penilaian dipecah menjadi fungsi murni:

```ts
deviationFrom(before: PositionEval, after: PositionEval | null, fenBefore: string, uci: string): Deviation
```
- `after` null berarti langkah mengakhiri game (skakmat atau remis): eval sesudah dibentuk seperti sekarang (`mate` untuk skakmat, `cp: 0` untuk remis).
- `evaluateDeviation(engine, fenBefore, uci)` tetap ada dan membungkus `deviationFrom` dengan dua panggilan `analyze`. **Perilakunya dan tes yang ada tidak berubah** (dipakai fase latihan).

## 5. Siklus analisis di fase main

Per giliran ada dua analisis, masing-masing dipakai dua kali, depth `CONFIG.depth.min` (12) untuk semua level:

1. **Analisis A**, `multiPv: 1`, atas posisi yang dihadapi pengguna. Dijalankan di latar belakang segera setelah posisi itu muncul (saat pengguna berpikir). Dipakai sebagai `before` untuk menilai langkah dan untuk Petunjuk (langkah terbaik = `lines[0].pv[0]`). Bila Petunjuk ditekan sebelum A selesai, tombol menunggu hasilnya.
2. **Analisis B**, `multiPv: 2`, atas posisi setelah langkah pengguna. Dipakai sebagai `after` untuk menilai langkah (`lines[0].eval`) dan oleh `pickMove` untuk memilih balasan lawan. Bila langkah pengguna mengakhiri game, B tidak dijalankan.

Waktu tunggu yang terasa hanya B. Selama A atau B berjalan, papan terkunci hanya untuk B (A tidak mengunci; pengguna boleh melangkah sebelum A selesai, dan langkah menunggu A). Setelah balasan lawan, analisis A untuk posisi baru langsung dimulai.

**Siklus engine:** engine dibuat di awal fase main (bukan lazy), dengan fungsi pembuat yang sama dengan fase latihan (`TrainingSession` meneruskannya agar tidak dibuat dua kali). `dispose()` saat halaman ditinggalkan; `engine.stop()` pada Ulangi langkah, Menyerah, dan Main lagi. Token sesi mengabaikan hasil terlambat, sama seperti fase latihan. `whenVisible()` dipanggil sebelum setiap analisis.

**Kegagalan engine:** bila engine gagal dimuat atau menganalisis (bukan AbortError), fase main tidak dapat berjalan karena lawan tak bisa melangkah. Panel menampilkan pesan "Stockfish tidak tersedia" dengan tombol **Coba lagi** (membuat ulang engine) dan **Kembali ke ringkasan latihan**. Tidak ada langkah yang hilang: posisi tetap seperti terakhir.

## 6. Komponen dan berkas

```
src/features/opening-trainer/
  lib/play.ts, play.test.ts                  (baru) LEVELS, pickMove, gameStatus, tally, pgnOf
  lib/evaluate.ts, evaluate.test.ts          (ubah) deviationFrom; wrapper tidak berubah
  lib/coach.ts, coach.test.ts                (ubah) peristiwa baru untuk fase main (bagian 7)
  components/PlaySession.tsx                 (baru) papan, mesin giliran, token pembatalan
  components/PlayPanel.tsx                   (baru) label terakhir, Petunjuk, Ulangi langkah, Menyerah
  components/PlaySummary.tsx                 (baru) hasil, hitungan label, PGN, tombol akhir
  components/TrainingSummary.tsx             (ubah) pemilih level + Lanjut bermain
  components/TrainingSession.tsx             (ubah) beralih ke PlaySession, meneruskan pembuat engine
src/styles/theme.css                         (ubah) gaya pemilih level, kotak PGN, label
```
`Board` tidak berubah (sudah punya `interactive`, `highlight`, `bestMove`, `resetKey`). Promosi selalu ke ratu dengan komentar `ponytail:`.

## 7. Pesan coach (templat, tanpa penjelasan karangan)

- Langkah dinilai: "`<SAN>`: `<Label>`." Untuk Inaccuracy, Mistake, Blunder ditambah "Peluang menang turun ±N%. Langkah yang lebih baik: `<SAN>`."
- Lawan melangkah: "Lawan memainkan `<SAN>`."
- Petunjuk: tingkat 1 "Coba gerakkan bidak di petak yang disorot.", tingkat 2 "Langkahnya ditunjukkan panah."
- Ulangi langkah: "Langkah dibatalkan. Giliranmu lagi."
- Akhir: "Skakmat, kamu menang.", "Skakmat, kamu kalah.", "Remis karena `<alasan>`.", "Kamu menyerah."
- Engine gagal: "Stockfish tidak tersedia, lawan tidak bisa melangkah."

## 8. Pengujian

**Unit (Vitest, tanpa React):**
- `pickMove`: Kuat selalu baris pertama; Sedang dan Mudah memilih baris kedua hanya bila `rng` di bawah peluang dan kerugian di bawah batas; baris kedua yang kalah skakmat tidak pernah dipilih; satu baris saja; hitam sebagai pemilih (arah kerugian benar).
- `gameStatus`: skakmat menang dan kalah (dua warna), pat, material tak cukup, tiga kali pengulangan, aturan 50 langkah (lewat `startFen`), game berjalan mengembalikan `null`.
- `tally` dan `pgnOf` (header `Result`, urutan langkah, PGN yang dapat diparse ulang oleh `chess.js`).
- `deviationFrom`: sama dengan keluaran `evaluateDeviation` untuk masukan yang sama; `after` null untuk skakmat dan remis. Seluruh tes `evaluate.test.ts` yang ada tetap lulus tanpa diubah.
- `coachMessage`: peristiwa baru.

**Browser (butir akhir plan):** Lanjut bermain di tiap level; label muncul tiap langkah; Petunjuk dua tingkat (termasuk saat A belum selesai); Ulangi langkah; Menyerah; akhir lewat skakmat; kotak PGN dan tombol salin (termasuk clipboard ditolak); engine gagal dimuat; Mulai ulang atau meninggalkan halaman saat lawan berpikir; Main lagi; tinggi sentuh tombol minimal 44px.

## 9. Risiko

1. **Kekuatan lawan kasar.** Mudah dan Sedang hanya memilih antara dua langkah teratas; bila langkah kedua pun kuat, lawan terasa kuat. Pembatas kekuatan UCI ditunda ke slice berikutnya bila terasa terlalu kuat.
2. **Waktu per giliran di HP** belum terukur. Analisis A di latar belakang mengurangi tunggu yang terasa, tetapi B tetap sekitar 1 detik di desktop dan bisa lebih lama di HP. Dicatat bila lambat.
3. **Pemakaian baterai dan panas** pada sesi panjang di HP: engine terus berjalan di latar belakang (analisis A). `whenVisible()` menjeda saat tab tersembunyi.
4. **Sesi tidak tersimpan:** memuat ulang halaman menghilangkan game yang sedang berjalan. Diterima untuk slice ini; PGN di ringkasan adalah satu-satunya cara menyimpan.
5. **Penilaian hanya label dasar:** tidak ada Brilliant dan Great, sehingga akurasi keseluruhan tidak dihitung di sini (Review lengkap yang menghitungnya).
