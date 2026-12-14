# le-chess: Slice Bukaan (ECO + Explorer) dan Halaman Utama

Tanggal: 2026-12-14
Status: Draf untuk ditinjau
Dokumen terkait: `2026-11-19-openings-design.md` (spec penuh, dipotong di sini), `2026-11-19-game-analysis-design.md`, `2026-11-19-architecture-design.md`

## 1. Tujuan dan batas

Slice ini memotong spec openings penuh menjadi bagian yang bisa jalan **tanpa backend** (tanpa Supabase, login, atau server function), dan menambah halaman utama.

**Termasuk**
1. Data ECO lokal (`public/eco.json`) dan modul `eco` (fungsi murni).
2. Bukaan di review game: badge nama + ECO, titik keluar teori, dan label Book yang aktif.
3. Explorer di `/openings`: jalur langkah dari ECO, tanpa statistik.
4. Halaman utama `/` dengan hero, kartu fitur, dan daftar game terakhir.
5. Header navigasi tetap. Review pindah ke `/review`.
6. Penyimpanan 10 review terakhir di localStorage.

**Di luar cakupan (ditunda)**
- Statistik Lichess (`openingStats`), tab "Bukaan saya", impor chess.com, repertoar dan latihan Leitner (semua butuh backend atau slice sendiri).
- Path explorer di URL.
- Cache offline `eco.json` lewat service worker.

## 2. Routing dan layout

| Rute | Isi |
|---|---|
| `/` | Beranda |
| `/review` | `ReviewWorkbench`. Search param opsional `game=<id>` membuka game tersimpan |
| `/openings` | Explorer |

- **Root layout:** header tetap berisi logo "le-chess" (ke `/`) dan tautan Review dan Bukaan, bertema brutalism yang ada. `<title>` diganti dari "TanStack Start Starter" ke "le-chess".
- `validateSearch` pada `/review` menerima `game` string opsional. Tanpa zod, cukup pemeriksaan tipe.

## 3. Halaman utama

- Hero: judul dan tagline.
- Dua kartu besar: **Review game** (ke `/review`) dan **Jelajah bukaan** (ke `/openings`).
- **Game terakhir:** maksimal 10, dari localStorage. Tiap baris: pemain, hasil, nama bukaan, akurasi putih dan hitam, tanggal simpan. Klik membuka `/review?game=<id>`. Tombol hapus per baris. Keadaan kosong punya teks sendiri.
- Daftar dibaca di klien lewat `useEffect` karena mode SPA tidak punya `localStorage` saat render server.

## 4. Data ECO

**Sumber:** repositori `lichess-org/chess-openings`, lima berkas TSV (`a.tsv` sampai `e.tsv`: ECO, nama, PGN). Disimpan di `data/eco/` dengan catatan atribusi. **Lisensi diverifikasi sebelum dikomit** (dikira CC0; bila ternyata berbeda, ikuti kewajibannya).

**Build:** `scripts/build-eco.mjs` memutar tiap baris dengan `chess.js` dan menulis `public/eco.json`. Hasil dikomit agar build tidak butuh jaringan. Hasil harus deterministik (kunci diurut).

```jsonc
{
  "version": 1,
  "positions": { "<EPD>": { "eco": "B00", "name": "King's Pawn Game" } | null },
  "next": { "<EPD>": ["e2e4", "d2d4"] }
}
```

- Kunci EPD (4 bidang pertama FEN), sehingga transposisi dikenali.
- `positions`: semua posisi di sepanjang jalur ECO. Ada sebagai kunci = masih teori. Hanya posisi akhir baris ECO yang punya nama (nilai non-null).
- `next`: langkah lanjutan UCI per EPD, digabung dari semua baris yang melewati posisi itu, tanpa duplikat, urut.

**Modul `features/openings/lib/eco.ts`**

```ts
createEco(data): {
  identify(uciMoves: string[]): { opening: Opening | null; leftTheoryPly: number | null }
  isBookPosition(epd: string): boolean
  openingAt(epd: string): Opening | null
  nextMoves(epd: string): string[]
}
loadEco(): Promise<Eco>   // fetch '/eco.json' sekali per sesi; promise yang sama untuk pemanggil berikutnya
```

`findPositionByName` ditunda bersama tab "Bukaan saya", satu-satunya pemakainya.

`identify` berjalan sepanjang game dan mengambil nama non-null **terakhir** yang ditemui selama posisi masih ada di data. Begitu posisi keluar dari data, `leftTheoryPly` ditetapkan (ply pertama di luar data) dan nama tidak berubah lagi. `null` bila seluruh game masih teori. Bila gagal dimuat, `loadEco` menolak dan tidak menyimpan hasil gagal, jadi pemanggilan berikutnya mencoba lagi.

## 5. Bukaan di review

- `useGameReview.start` memanggil `loadEco()` dulu, lalu mengoper `isBookPosition` sebagai `isBook` ke `reviewGame` (parameter itu sudah ada). Logika klasifikasi tidak berubah.
- `ReviewResult` ditambah `opening: Opening | null` dan `leftTheoryPly: number | null` dari `identify`.
- `Summary` menampilkan `OpeningBadge` (ECO + nama) dan "Keluar teori di langkah N (…SAN)". Bila tidak dikenal: "Bukaan tidak dikenal".
- **Kegagalan memuat ECO tidak memblokir review:** review jalan tanpa label Book dan tanpa badge.

## 6. Explorer (`/openings`)

- Menyimpan `path: string[]` (UCI) dari posisi awal. Papan memakai `shared/components/board` yang ada.
- Panel: nama dan ECO di posisi sekarang (`openingAt`), lalu daftar langkah lanjutan dari `nextMoves` dalam SAN. Tiap baris menampilkan nama bukaan yang dicapai langkah itu (bila ada). Klik baris atau mainkan langkah di papan menambah ke `path`.
- Tombol: mundur satu langkah, ke awal.
- Langkah legal di luar data ECO tetap boleh. Daftar kosong dengan keterangan "Di luar teori ECO". Mundur tetap berfungsi.
- Promosi di papan selalu menjadi ratu (data ECO tidak memuat promosi bawah). Daftar langkah diurut menurut SAN.
- Bila `loadEco` gagal: pesan galat singkat dengan tombol "Coba lagi"; papan tidak terblokir.
- Di HP, daftar langkah berupa blok di bawah papan. Target sentuh minimal 44px. Keadaan memuat, kosong, dan galat punya tampilan sendiri.

## 7. Penyimpanan game (`features/game-review/lib/history.ts`)

- Kunci `le-chess:reviews:v1`: larik `SavedGame` = `{ id, savedAt, pgn, depth, summary, result }`. `summary` = nama pemain (header PGN), hasil, akurasi putih dan hitam, nama bukaan. `result` = `ReviewResult` lengkap.
- Fungsi: `listGames`, `getGame(id)`, `saveGame`, `removeGame`. Menerima objek bergaya `Storage` agar bisa dites tanpa browser.
- Maksimal 10, terbaru di depan. PGN dan depth yang sama menggantikan entri lama.
- JSON rusak atau versi tidak cocok dibaca sebagai daftar kosong.
- Kuota penuh: entri tertua dibuang berulang sampai muat. Bila game itu sendirian pun tidak muat, game tidak disimpan dan penyimpanan tidak berubah; review tetap tampil tanpa galat yang mengganggu.
- Disimpan sekali saat status review menjadi `done`. Game yang dimuat dari `?game=<id>` tidak disimpan ulang dan tidak menjalankan engine. Id yang tidak ditemukan menampilkan pesan dan form PGN biasa.

## 8. Struktur berkas

```
data/eco/{a..e}.tsv, data/eco/README.md   (sumber + atribusi)
scripts/build-eco.mjs
public/eco.json
src/features/openings/
  index.ts                  (loadEco, OpeningBadge)
  lib/eco.ts, eco.test.ts
  components/OpeningExplorer.tsx, OpeningBadge.tsx
src/features/game-review/lib/history.ts, history.test.ts
src/features/home/components/Home.tsx, RecentGames.tsx
src/shared/components/SiteHeader.tsx
src/routes/index.tsx (beranda), review.tsx, openings.tsx, __root.tsx (header, title)
```

## 9. Pengujian

- **`eco.test.ts`** (memakai `eco.json` asli): bukaan terkenal dikenali; transposisi menghasilkan bukaan yang sama; `leftTheoryPly` untuk game yang keluar teori di ply tertentu, yang seluruhnya teori (`null`), dan yang tak dikenal sejak ply pertama; `isBookPosition` dan `nextMoves` untuk posisi awal dan di luar data. Nama dan kode contoh ditentukan dari data sumber saat implementasi.
- **Build ECO:** skema valid, semua EPD berisi 4 bidang, jumlah posisi dalam rentang wajar, hasil deterministik antar-eksekusi.
- **`review.test.ts`:** satu kasus baru, dengan `isBook` terisi langkah teori berlabel Book.
- **`history.test.ts`:** simpan dan baca, batas 10 dengan yang tertua terbuang, penggantian PGN dan depth yang sama, hapus, JSON rusak, kuota penuh (storage palsu yang melempar).
- **UI** (beranda, header, explorer) tanpa tes komponen, mengikuti pola kode yang ada. Diperiksa lewat `typecheck` dan browser: beranda kosong dan terisi, buka game tersimpan, hapus game, explorer maju dan mundur, badge bukaan dan label Book di review.

## 10. Risiko

1. **Lisensi dan format data ECO:** diverifikasi sebelum komit (bagian 4).
2. **Ukuran `eco.json`:** terukur 1,2 MB mentah dan sekitar 163 KB setelah gzip (7.983 posisi), dimuat sekali per sesi. Tidak perlu dipisah. Waktu muat di HP nyata belum diukur.
3. **Ukuran `ReviewResult` di localStorage:** terukur 16.563 karakter untuk satu game Opera (33 ply, depth 14). Sepuluh game sekitar 165 KB, jauh di bawah batas sekitar 5 MB. Penanganan kuota ada di bagian 7.
4. **Cakupan ECO untuk varian modern:** bukaan di luar data tidak bernama dan tidak berlabel Book. Diterima.
