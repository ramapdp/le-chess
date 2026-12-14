# Import Game dari Chess.com dan Pemilih Sumber: Desain

Tanggal: 2026-12-14. Lanjutan dari `2026-12-14-lichess-import-design.md`. Menambah Chess.com sebagai sumber kedua di panel import halaman `/review`, dengan toggle untuk memilih sumber.

## 1. Tujuan dan batas

**Masalah:** panel import hanya mengenal Lichess. Pengguna Chess.com tetap harus menyalin PGN secara manual.

**Dalam cakupan**
- Sumber **Chess.com** di panel import: username → 20 game terbaru → klik mengisi kolom PGN.
- Toggle **Lichess | Chess.com** di atas input. Satu input dan satu daftar dipakai bergantian.
- Sumber terakhir dan username per sumber diingat di `localStorage`.
- Pemindahan tipe dan error bersama ke modul sendiri, supaya Chess.com tidak melempar error bernama Lichess.

**Di luar cakupan (ditunda)**
- Pemilih bulan atau filter (rated, warna, kontrol waktu).
- Deteksi sumber otomatis dari URL game yang ditempel.
- Menggabungkan hasil dari dua sumber dalam satu daftar.
- Proxy server: **CORS API publik Chess.com sudah dibuktikan** lewat `fetch` dari halaman beda asal (`https://example.com`) di Chrome; status 200 dan body terbaca. Tidak perlu proxy.

## 2. Alur pengguna

1. Panel menampilkan toggle dua tombol, input username, tombol **Ambil**. Sumber awal dibaca dari `le-chess:import-source` (bawaan `lichess`).
2. Mengganti sumber: permintaan yang sedang berjalan dibatalkan, daftar dan error dikosongkan, input diisi username tersimpan milik sumber itu.
3. **Ambil** memuat 20 game terbaru dari sumber terpilih. Daftar, klik baris, dan tombol **Analisis** sama seperti spesifikasi Lichess.

## 3. Modul bersama `lib/importTypes.ts` (baru)

Dipindahkan dari `lib/lichess.ts`, tanpa perubahan perilaku:

```ts
type ImportedGame = { id; white; black; whiteRating?; blackRating?; result: '1-0'|'0-1'|'1/2-1/2'|'*'; speed; createdAt /* ms */; pgn }
type ImportErrorCode = 'invalid' | 'not-found' | 'rate-limit' | 'network'
class ImportError extends Error { code: ImportErrorCode }   // sebelumnya LichessError
isValidUsername(u: string): boolean                           // /^[A-Za-z0-9_-]{2,30}$/, dipakai kedua sumber
```

`lib/lichess.ts` mengimpor dari sini dan tetap mengekspor `parseGames` dan `fetchGames`. `LichessError` dan `LichessErrorCode` dihapus; tes dan komponen memakai nama baru.

## 4. Modul `lib/chesscom.ts` (baru)

```ts
parseMonth(json: unknown): ImportedGame[]   // terbaru dulu
fetchGames(username: string, signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<ImportedGame[]>
```

- **Endpoint:** `https://api.chess.com/pub/player/{username}/games/archives` (daftar URL arsip per bulan, dari terlama), lalu tiap URL arsip (berisi `games[]`). Username diubah ke huruf kecil dan di-encode (API menuntut huruf kecil).
- **`fetchGames`:** menolak username tidak valid tanpa request (`ImportError('invalid')`). Dari daftar arsip, hanya URL yang diawali `https://api.chess.com/pub/player/` yang dipakai (URL dari respons tidak dipercaya mentah-mentah). Mengambil maksimal **3 bulan terakhir**, dari yang terbaru, berurutan, berhenti saat terkumpul 20 game. Hasil dipotong 20.
- **`parseMonth`:** membuang game dengan `rules !== 'chess'` atau tanpa `uuid`, `pgn`, atau `end_time` bertipe benar. Pemetaan: `uuid` → `id`; `white.username` / `black.username` → nama (cadangan `Anonim`); `rating` apa adanya; `time_class` → `speed`; `end_time * 1000` → `createdAt`; `pgn` apa adanya. `result` dibaca dari header PGN `[Result "…"]` (cadangan `*`), bukan dari nilai `result` per pemain. Urutan dibalik karena arsip dari terlama.
- **Error:** HTTP 404 pada daftar arsip → `not-found`; 429 → `rate-limit`; status lain, kegagalan jaringan, atau JSON rusak → `network`. 404 pada arsip bulanan dipetakan ke `network` (pengguna sudah terbukti ada). Kegagalan di bulan mana pun menggagalkan seluruh pengambilan; daftar setengah jadi tidak dikembalikan. `AbortError` diteruskan apa adanya.
- Arsip kosong atau semua game non-standar menghasilkan daftar kosong (komponen menampilkan pesan "tidak ada game").

## 5. Komponen `components/GameImport.tsx` (mengganti `LichessImport.tsx`)

```tsx
<GameImport onPick={(pgn: string) => void} disabled={boolean} />
```

- Toggle: `<div role="group" aria-label="Sumber game">` berisi dua `Button` (`variant="default"` untuk yang aktif, `"outline"` untuk lainnya) dengan `aria-pressed`. Tidak ada CSS baru untuk toggle.
- Penyimpanan: `le-chess:import-source` (`lichess` | `chesscom`), `le-chess:lichess-user` (kunci yang sudah ada), `le-chess:chesscom-user` (baru). Nama pengguna ditulis hanya setelah fetch berhasil. Semua akses `localStorage` di `try/catch`.
- Ganti sumber (juga saat loading): batalkan permintaan, `loading=false`, kosongkan daftar dan error, simpan sumber, isi input dari username tersimpan sumber baru. Toggle nonaktif hanya saat `disabled` (analisis berjalan).
- Pesan error menyebut sumber:

| Kode | Pesan |
|------|-------|
| `invalid` | Username tidak valid (2–30 karakter: huruf, angka, `_`, `-`). |
| `not-found` | Pengguna tidak ditemukan di {Lichess/Chess.com}. |
| `rate-limit` | Terlalu banyak permintaan ke {sumber}, coba lagi sebentar lagi. |
| `network` | Gagal terhubung ke {sumber}. |
| daftar kosong | Tidak ada game standar untuk pengguna ini. |

- Label input: **Username**. Judul panel (`aria-label`): "Import game".

## 6. Perubahan di `ReviewWorkbench`

Ganti impor dan penggunaan `LichessImport` dengan `GameImport`; props sama.

## 7. Pengujian

- `importTypes`: tes `isValidUsername` yang sudah ada dipindah (impor saja yang berubah, di `lichess.test.ts`).
- `lichess.test.ts`: `LichessError` → `ImportError`; isi tes tetap.
- `chesscom.test.ts` (baru): `parseMonth` (game normal; varian non-`chess` dibuang; urutan dibalik; hasil dari header PGN dan cadangan `*`; entri tanpa `uuid`/`pgn`/`end_time` dilewati; `json` bukan objek → `[]`). `fetchGames` dengan `fetch` palsu: username huruf besar dikirim huruf kecil; mengambil bulan terbaru dulu dan berhenti saat 20 game; mundur ke bulan sebelumnya bila kurang; batas 3 bulan; URL arsip di luar `api.chess.com/pub/player/` diabaikan; 404 arsip → `not-found`; 429 → `rate-limit`; 500 dan JSON rusak → `network`; 404 pada bulan → `network`; username tidak valid tanpa request; `AbortError` diteruskan.
- Komponen: tanpa tes (konvensi proyek). Verifikasi manual di browser: toggle dan pengingat sumber, kedua sumber memuat daftar, ganti sumber saat loading tidak menyisakan daftar lama, klik mengisi textarea, Analisis berjalan.

## 8. Risiko dan catatan

- **Jumlah request:** paling banyak 4 per klik Ambil untuk Chess.com (1 daftar arsip + 3 bulan). Cloudflare di depan API bisa menolak `curl` (terbukti 403), tetapi `fetch` dari browser lolos.
- **Header `access-control-allow-origin` tidak terbaca skrip** (bukan header yang diekspos); keberhasilan `fetch` itulah buktinya, bukan header-nya.
- **Privasi:** hanya username publik yang dikirim ke `api.chess.com`.
