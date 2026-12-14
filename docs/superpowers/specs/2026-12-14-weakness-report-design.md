# Laporan Kelemahan, Repertoire dari Game Sendiri, dan Leitner Puzzle — Desain

Tanggal: 2026-12-14

## Tujuan

Menyatukan tiga fitur yang sudah ada (review game, latihan bukaan, puzzle) lewat satu laporan: aplikasi
menunjukkan 3–5 kelemahan pemain dari game-nya sendiri, lalu tiap kelemahan punya tombol langsung ke
latihan yang relevan. Puzzle dari kesalahan sendiri dijadwalkan ulang dengan kotak Leitner.

Tanpa backend. Semua data di localStorage lewat antarmuka `KV` yang sudah ada di `history.ts`.
Ekspor/impor JSON menjadi cadangan manual.

## Keputusan

| Topik | Keputusan |
|---|---|
| Identitas pemain | Username Lichess/Chess.com tersimpan (`le-chess:lichess-user`, `le-chess:chesscom-user`) dicocokkan dengan nama Putih/Hitam di PGN, tanpa membedakan huruf besar-kecil. Tidak cocok = game tidak dihitung; game dengan hasil `*` (belum selesai) juga tidak dihitung karena hasilnya tidak diketahui. |
| Sampel | Catatan ringkas (digest) terpisah dari 10 game penuh; maks 200 digest. |
| Backend | Tidak ada. Sinkron antar perangkat di luar cakupan. |
| Isi laporan | Cermin + tombol aksi, maks 5 kelemahan. |
| Titik keluar teori | Latih sampai ply tempat pemain keluar teori (hanya bila itu langkah pemain). |
| Jadwal puzzle | Kotak Leitner sederhana, level 0–4. |
| Struktur kode | Fitur baru `src/features/progress`; Leitner di `puzzles/lib`; tanpa perubahan di `trainer.ts`. |

## 1. Data dan penyimpanan

### Digest (`progress/lib/digest.ts`)

Dihitung dari `ReviewResult` yang sudah ada saat `saveGame` dipanggil.

```ts
type Phase = 'opening' | 'middle' | 'end'
type PhaseStat = { moves: number; errors: number } // errors = mistake + blunder + miss
type Digest = {
  key: string            // hash PGN; review ulang menggantikan, tidak menggandakan
  playedAt: number
  color: 'w' | 'b'
  result: 'win' | 'loss' | 'draw'
  opening: { eco: string; name: string } | null
  accuracy: number | null
  phases: Record<Phase, PhaseStat>
  // Hanya bila langkah pertama di luar teori adalah langkah pemain; maks 16 ply.
  exit: { ply: number; san: string[] } | null
}
```

- Batas fase: pembukaan = 12 langkah pertama (24 ply); akhir permainan = posisi pertama dengan material
  non-pion gabungan kedua sisi ≤ 13 (N/B=3, R=5, Q=9); sisanya menengah. Konstanta dan `phaseOf(fen, ply)` ada di
  `shared/lib/phase.ts` (dipakai `puzzles` dan `progress` tanpa dependensi melingkar).
- `exit.ply` memakai `leftTheoryPly`; bila ply itu bukan giliran pemain, `exit = null`. `exit.san` berisi langkah buku
  *sebelum* langkah keluar (`ply = san.length + 1`).
- Kunci `le-chess:digests:v1`, bentuk `{version: 1, items}`, maks 200 (terlama dibuang). Gagal tulis diabaikan.

### Identitas (`progress/lib/identity.ts`)

`sideOf(pgnHeaders, usernames) -> 'w' | 'b' | null`. Null = game tidak dihitung; `makeDigest` mengembalikan null.

### Leitner (`puzzles/lib/leitner.ts`)

```ts
type Card = { id: string; fen: string; line: string[]; color: Color; rating: number; san?: string; level: 0|1|2|3|4; due: number }
```

- Interval hari per level: `[0, 1, 3, 7, 14]`. Hasil bersih naik satu level (di level 4 tetap, +14 hari).
  Salah, petunjuk, atau solusi dilihat → level 0, jatuh tempo sekarang.
- Kartu dibuat saat `saveGame` dari `puzzlesFrom([game])`; dedupe lewat FEN; maks 300 (buang level tertinggi
  dengan jatuh tempo terjauh). Kartu menyalin FEN dan solusi, jadi tetap ada setelah game asal terdorong keluar.
- Kunci `le-chess:leitner:v1`, `{version: 1, items}`.
- Seed pertama: bila kunci digest atau Leitner belum ada, isi dari `listGames` yang tersisa.

### Cadangan

Ekspor: satu berkas JSON berisi digest, Leitner, riwayat review, dan statistik puzzle. Impor: validasi
`version` dan bentuk, tolak bila salah dengan pesan error, lalu **gabungkan** (dedupe kunci yang sama), bukan timpa.

## 2. Logika laporan (`progress/lib/weakness.ts`, fungsi murni)

`weaknesses(digests) -> Weakness[]`, maks 5, urut dampak menurun.

- **Fase lemah.** Tingkat kesalahan fase = Σerrors ÷ Σmoves di fase itu. Masuk bila tingkat ≥ 1,5× tingkat
  keseluruhan dan Σmoves ≥ 40. Dampak = (tingkat fase − tingkat keseluruhan) × Σmoves.
  Aksi: `/puzzle?mode=own&phase=<phase>`.
- **Opening bermasalah.** Kelompok per `familyOf(opening.name)` **dan sisi** (Sicilian sebagai Putih dan Hitam dipisah). Masuk bila ≥ 3 game dan (skor ≤ 40%
  dengan menang=1, seri=0,5, atau tingkat kesalahan fase pembukaan ≥ 1,5× rata-rata pembukaanmu).
  Dampak = Σerrors pembukaan di kelompok − (rata-rata tingkat kesalahan pembukaan × Σmoves pembukaan di kelompok),
  minimal 0; satuannya sama dengan fase lemah sehingga keduanya bisa diurutkan bersama. Teks memuat ply
  keluar teori yang paling sering. Aksi: `/latihan?line=<id>&color=<c>&stop=<ply>`; `<id>` = line ECO terpendek
  yang diawali `exit.san` dan lebih panjang dari `exit.ply`. Tidak ada → tombol disembunyikan.
- **Batas sampel.** < 5 digest: tidak ada klaim kelemahan; tampil "Butuh N game lagi". Temuan di bawah ambang
  tidak ditampilkan.
- **Ringkasan.** Jumlah game, rata-rata akurasi, selisih terhadap 10 game sebelumnya (hanya bila ≥ 20 game).
- Tidak dimasukkan: konversi endgame, pola waktu, Putih vs Hitam.

## 3. Trainer, UI, rute

- **Trainer.** `stopAt` = `lineToUci(pgn).slice(0, stopAt)` di `OpeningTrainer`; `trainer.ts` tidak berubah.
  Rute `/latihan` menambah `stop?: number` (divalidasi seperti `line`, undefined bila tidak valid).
- **`OwnMistakes`.** Menjadi sesi antrean Leitner (kartu jatuh tempo, urut `due`). Rating/streak tetap lewat
  `applyResult` + `loadStats('game')`. Antrean kosong: "Tidak ada yang jatuh tempo, berikutnya N hari lagi".
  Filter `phase` memakai `phaseOf(card.fen, ply)`.
- **Rute `/puzzle`.** Menambah `mode?` (`rated|rush|own`) dan `phase?`; tab dipilih dari parameter.
- **`/laporan`.** Ringkasan, daftar kelemahan + tombol aksi, "N game tidak dihitung (username tidak cocok)",
  Ekspor/Impor. Item kelima "Laporan" di dock `SiteHeader`.

## 4. Galat

- localStorage tidak tersedia atau penuh: diabaikan diam-diam seperti `history.ts` dan `saveStats`; review tidak boleh gagal karenanya.
- Data ECO gagal dimuat: tombol aksi opening disembunyikan, temuan tetap tampil.
- Impor JSON rusak: pesan error, data lama tidak berubah.

## 5. Pengujian (vitest, hanya `lib`)

- `digest`: batas fase, `exit` hanya bila langkah pemain, `miss` dihitung error, tanpa username cocok → null.
- `weakness`: ambang 1,5×, minimal 40 langkah dan 3 game, minimal 5 digest, urutan dampak, maks 5.
- `leitner`: naik/turun level, jatuh tempo, dedupe FEN, batas 300, seed pertama.
- Pencarian line ECO untuk aksi opening; impor JSON valid dan rusak.

## Di luar cakupan

Sinkron antar perangkat, endgame trainer, penandaan "ini saya" manual untuk PGN yang tidak cocok username.
