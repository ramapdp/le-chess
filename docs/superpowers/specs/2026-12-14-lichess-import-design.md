# Import Game dari Lichess: Desain

Tanggal: 2026-12-14. Menambah satu cara mengisi kolom PGN di halaman `/review`: mengambil game terbaru seorang pengguna Lichess.

## 1. Tujuan dan batas

**Masalah:** Review hanya menerima PGN yang ditempel. Pengguna harus membuka Lichess, mencari game, menyalin PGN, lalu kembali ke aplikasi.

**Dalam cakupan**
- Panel **Import dari Lichess** di halaman Review, di atas textarea PGN.
- Pengguna mengetik username, aplikasi menampilkan 20 game terbaru, pengguna mengklik satu, lalu kolom PGN terisi.
- Username diingat di `localStorage`.
- Game bervarian non-standar dibuang dari daftar.

**Di luar cakupan (ditunda)**
- Filter (rated, warna, kontrol waktu) dan paginasi. Tambahkan bila 20 game terbaru terbukti kurang.
- Chess.com (API arsip bulanan, butuh parser sendiri).
- Login OAuth Lichess. Game publik tidak membutuhkannya.
- Penanda "sudah dianalisis" pada baris game.
- Analisis otomatis setelah klik. Tombol **Analisis** tetap manual agar CPU engine tidak jalan tanpa konfirmasi.

## 2. Alur pengguna

1. Di `/review`, panel import tampil di atas textarea. Input username berisi nilai tersimpan, bila ada.
2. Pengguna menekan **Ambil**. Tombol dan input nonaktif selama loading.
3. Daftar 20 game muncul, satu baris per game: `Putih vs Hitam · hasil · kontrol waktu · tanggal`. Nama pemain dengan rating bila tersedia (`rama (1650)`).
4. Klik baris memanggil `onPick(pgn)`. Kolom PGN terisi dan daftar tetap terlihat, sehingga pengguna bisa memilih game lain.
5. Pengguna menekan **Analisis** seperti biasa.

## 3. Modul `lib/lichess.ts` (di `features/game-review`)

Nama file sama dengan `features/puzzles/lib/lichess.ts` tetapi beda fitur dan tidak saling impor.

```ts
type ImportedGame = {
  id: string
  white: string; black: string
  whiteRating?: number; blackRating?: number
  result: '1-0' | '0-1' | '1/2-1/2' | '*'
  speed: string          // 'blitz', 'rapid', dan seterusnya, apa adanya dari Lichess
  createdAt: number      // epoch ms
  pgn: string
}

parseGames(ndjson: string): ImportedGame[]
fetchGames(username: string, signal?: AbortSignal): Promise<ImportedGame[]>
isValidUsername(u: string): boolean   // /^[A-Za-z0-9_-]{2,30}$/
```

- **Endpoint:** `GET https://lichess.org/api/games/user/{username}?max=20&pgnInJson=true`, header `Accept: application/x-ndjson`. Satu request menghasilkan metadata dan PGN, jadi tidak ada request kedua saat klik. Pemanggilan langsung dari browser (API Lichess mengizinkan CORS; tanpa proxy server).
- **`parseGames`:** memecah per baris, `JSON.parse` tiap baris, melewati baris kosong atau rusak. Membuang game dengan `variant !== 'standard'`. Nama pemain dari `players.{white,black}.user.name`; bila tidak ada (anonim, AI), pakai `Anonim` atau `Stockfish level N` dari `aiLevel`. Hasil dari `winner` dan `status` (`draw` dan `stalemate` menjadi remis, tanpa `winner` dan status lain menjadi `*`). Urutan sesuai respons (terbaru dulu).
- **`fetchGames`:** menolak username tidak valid sebelum request (melempar `LichessError('invalid')`). Memetakan HTTP 404 ke `'not-found'`, 429 ke `'rate-limit'`, kegagalan lain atau jaringan ke `'network'`. `AbortError` diteruskan apa adanya agar pemanggil bisa mengabaikannya.
- `LichessError` membawa `code: 'invalid' | 'not-found' | 'rate-limit' | 'network'`.

## 4. Komponen `components/LichessImport.tsx`

```tsx
<LichessImport onPick={(pgn: string) => void} disabled={boolean} />
```

- State: `user`, `games | null`, `loading`, `error`.
- `AbortController` di ref. Pencarian baru membatalkan yang lama; unmount membatalkan yang berjalan. Respons yang dibatalkan tidak menyentuh state.
- `disabled` (dari workbench saat analisis berjalan) menonaktifkan tombol dan baris daftar.
- Username disimpan ke `localStorage` kunci `le-chess:lichess-user` setelah fetch **berhasil**, bukan saat mengetik. Akses `localStorage` dibungkus `try/catch`, mengikuti pola `history.ts`.
- Pesan error memakai `role="alert"` dan kelas `error` yang sudah dipakai workbench:

| Kode | Pesan |
|------|-------|
| `invalid` | Username tidak valid (2–30 karakter: huruf, angka, `_`, `-`). |
| `not-found` | Pengguna tidak ditemukan. |
| `rate-limit` | Terlalu banyak permintaan ke Lichess, coba lagi sebentar lagi. |
| `network` | Gagal terhubung ke Lichess. |
| daftar kosong | Tidak ada game standar untuk pengguna ini. |

- Aksesibilitas: input berlabel (`<label htmlFor>`), daftar berupa `<ul>` dengan `<button>` per baris (bukan `div` yang bisa diklik), fokus keyboard normal.

## 5. Perubahan di `ReviewWorkbench`

Satu baris: `<LichessImport onPick={setPgn} disabled={running} />` di atas blok PGN. Tidak ada perubahan pada `start()`, penyimpanan history, atau routing.

## 6. Pengujian

- `lichess.test.ts`: `parseGames` dengan fixture NDJSON (game normal; varian non-standar dibuang; baris rusak dan kosong dilewati; pemain anonim dan AI; hasil menang, kalah, remis, dan tanpa `winner`). `isValidUsername` (batas panjang, karakter terlarang). `fetchGames` dengan `fetch` palsu: 200, 404, 429, 500, lemparan jaringan, dan `AbortError` diteruskan; URL berisi username ter-encode dan `max=20`.
- Komponen tidak punya tes sendiri; proyek ini tidak memakai tes komponen. Verifikasi manual di browser: username valid, tidak ada, dan kosong; klik game mengisi textarea; analisis berjalan normal dari PGN hasil import.

## 7. Risiko dan catatan

- **Rate limit Lichess:** satu request per klik Ambil, jauh di bawah batas. 429 ditangani dengan pesan di atas.
- **Ukuran respons:** 20 PGN kecil (puluhan KB). Textarea punya `maxLength={50_000}`; PGN game Lichess normal jauh di bawahnya, tetapi PGN yang terpotong akan gagal di parser dengan pesan error review yang sudah ada.
- **Privasi:** hanya username publik yang dikirim ke `lichess.org`. Tidak ada data lain dan tidak ada token.
