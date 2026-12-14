# Kategori Kesalahan, Latihan per Kategori, dan Bukti Kemajuan — Desain

Tanggal: 2026-12-14

## Tujuan

Laporan kelemahan sekarang hanya membedakan kesalahan per **fase** (pembukaan, menengah, akhir). Spec ini
menambah **jenis** kesalahan (mis. garpu terlewat, bidak menggantung), supaya latihan bisa disaring per jenis, dan
menambah **bukti kemajuan**: apakah tingkat kesalahan suatu jenis turun di game nyata setelah dilatih.

Tanpa backend dan tanpa analisis engine tambahan. Klasifikasi memakai PV yang sudah tersimpan di hasil review.
Dibangun di atas fitur yang ada: `explain.ts` (deteksi mat dan bidak menggantung), `digest.ts`, `leitner.ts`,
`weakness.ts`, `OwnMistakes`, dan `Laporan`.

## Keputusan

| Topik | Keputusan |
|---|---|
| Taksonomi | 9 kategori: 5 dasar ditambah taktik (garpu, tusukan, serangan ganda, promosi). Satu kesalahan masuk satu kategori, dicek berurutan; sisanya `posisi`. |
| Lokasi klasifikasi | `game-review/lib/mistakeKind.ts`, fungsi murni, diekspor lewat `index.ts`. |
| Penyimpanan | Dihitung saat game disimpan; disimpan di `Digest.cats` dan `Card.kind`/`Puzzle.kind`. Field opsional, tanpa kenaikan versi skema. |
| Game lama | Diisi ulang hanya bila game penuhnya (maks 10) masih tersimpan. Selebihnya tetap tanpa kategori dan tidak ikut tren kategori. |
| Ukuran kemajuan | Tingkat kesalahan per kategori di game nyata: 10 game terbaru vs 10 sebelumnya. Hasil puzzle tidak dipakai. |
| Kategori `posisi` | Tampil di rincian, tapi tidak pernah jadi kelemahan dan tidak masuk baseline. |
| Struktur kode | Tanpa fitur baru. Klasifikasi di `game-review`, filter di `puzzles`, laporan di `progress`. Arah dependensi tetap `progress → puzzles → game-review`. |

## 1. Klasifikasi (`game-review/lib/mistakeKind.ts`)

```ts
export const KINDS = ['mat', 'promosi', 'garpu', 'tusukan', 'serangan-ganda',
                      'menggantung', 'peluang-material', 'tukar-rugi', 'posisi'] as const
export type Kind = (typeof KINDS)[number]
export const KIND_LABEL: Record<Kind, string>   // nama Indonesia, dipakai chip dan laporan

classifyMistake(move: AnalyzedMove, before: PositionEval, after: PositionEval, fenBefore: string): Kind
kindOfMove(r: Pick<ReviewResult, 'fens' | 'evals'>, move: AnalyzedMove): Kind  // 'posisi' bila fens/evals kurang
```

Hanya dipanggil untuk langkah berlabel `mistake`, `blunder`, atau `miss` (`inaccuracy` tidak dihitung, sama dengan
`errors` di digest). Tidak ada panggilan engine; hanya PV yang sudah ada.

Urutan pengecekan; hasil pertama yang cocok menang. Taktik dicek sebelum material karena taktik menjelaskan kenapa
material hilang.

| # | Kategori | Kondisi |
|---|---|---|
| 1 | `mat` | Melewatkan mat atau memberi mat (logika yang sama dengan `explainMove`). |
| 2 | `promosi` | Langkah terbaik (`move.best`) adalah promosi, langkah yang dimainkan bukan. |
| 3 | `garpu` | Langkah pertama PV lawan setelah langkahmu (taktik yang diizinkan), atau langkah terbaikmu (taktik yang terlewat), membuat satu bidak (bukan pion atau raja) menyerang ≥ 2 target: bidak lawan bernilai ≥ 3 atau raja yang lebih mahal dari penyerang atau tak terlindungi. Bidak penyerang tidak boleh bisa langsung ditangkap murah. |
| 4 | `tusukan` | Bidak jarak jauh (gajah, benteng, ratu) yang aman menyerang bidak lawan A, dan di belakang A pada garis yang sama ada bidak lawan B dengan nilai A > B ≥ 3 (B tak terlindungi atau setidaknya bernilai sama dengan penyerang). Sumber sama dengan #3. |
| 5 | `serangan-ganda` | Langkah itu menciptakan ≥ 2 target baru (belum terancam sebelum langkah) yang diserang oleh ≥ 2 bidak berbeda (termasuk serangan tersingkap). Sumber sama dengan #3. |
| 6 | `menggantung` | Langkahmu meninggalkan bidak yang bisa diambil gratis (logika `explainMove`). |
| 7 | `peluang-material` | Garis terbaik sebelum langkah (2 ply: langkahmu lalu balasan lawan) menambah neraca material pemain ≥ 2, tetapi langkah yang dimainkan bukan langkah terbaik itu. |
| 8 | `tukar-rugi` | Neraca material pemain turun ≥ 2 dalam 4 ply pertama PV setelah langkah (berakhir di langkahmu, supaya tukar seimbang tidak terhitung), memakai `materialBalance` di `sacrifice.ts`. |
| 9 | `posisi` | Sisanya: kesalahan strategis tanpa taktik jelas. |

Logika yang sudah ada di `explain.ts` dipakai ulang, bukan ditulis ulang: `explain.ts` mengekspor `play`, `mateFacts`
(skor mat sebelum/sesudah) dan `hungPiece` (bidak menggantung), dan `explainMove` memakainya juga. Satu definisi.

Batas yang diterima (tandai dengan komentar `ponytail:` di kode): deteksi taktik berbasis pola pada 2–3 ply PV,
jadi taktik yang lebih dalam jatuh ke `menggantung`, `tukar-rugi`, atau `posisi`. Detektor yang meleset tidak merusak
data; ia hanya mengurangi kespesifikan.

## 2. Data dan penyimpanan

Semua perubahan bersifat tambahan; tidak ada kunci penyimpanan yang berganti versi.

**Digest** (`progress/lib/digest.ts`):

```ts
cats?: Partial<Record<Kind, number>>  // jumlah kesalahan pemain per kategori di game ini
```

- `makeDigest` mengisinya dari langkah mistake, blunder, dan miss milik pemain lewat `classifyMistake`.
- Invarian: jumlah semua nilai di `cats` = jumlah `errors` di ketiga `phases`.
- `undefined` berarti belum diklasifikasi, **bukan** nol. Tren dan kelemahan kategori hanya memakai digest yang punya
  `cats`.
- Tingkat per kategori = `cats[kind] / total langkah pemain`; total langkah dijumlah dari `phases`.

**Puzzle dan kartu Leitner:**

- `Puzzle.kind?` dan `Card.kind?`. `puzzlesFrom` mengisinya: `before = evals[ply-1]`, `after = evals[ply]`,
  `fenBefore = fens[ply-1]`.
- Kartu menyalin `kind`, jadi tetap ada setelah game asal terdorong keluar.

**Pengisian ulang:** satu kali, di `recordGame` tempat `ensureDigests`/`ensureDeck` sudah dipanggil. Kartu tanpa
`kind` dicocokkan lewat id `gameId:ply`, digest tanpa `cats` lewat `key`, ke game penuh yang masih tersimpan. Yang
tidak ditemukan dibiarkan.

**Cadangan:** ekspor menyertakan field baru apa adanya. Impor menerima item tanpa `cats`/`kind`. Saat menggabungkan
dua item berkunci sama, yang punya kategori menang.

## 3. Latihan per kategori

- `routes/puzzle.tsx`: `Search` mendapat `kind?: Kind`, divalidasi dengan `KINDS.find`; nilai tak dikenal jadi
  `undefined`. `key` komponen ditambah `kind` supaya tautan dari laporan memulai ulang sesi.
- `dueCards(deck, now, filter?: { phase?: Phase; kind?: Kind })`: parameter ketiga berubah dari `phase?` menjadi objek;
  keduanya boleh bersamaan. Satu-satunya pemanggil adalah `OwnMistakes`.
- Kartu tanpa `kind` tidak lolos filter kategori mana pun, tetapi tetap muncul di "Semua".
- `OwnMistakes`: deret chip di atas papan, "Semua" plus satu chip per kategori yang punya kartu, dengan jumlah kartu
  jatuh tempo (mis. "Garpu · 3"). Memilih chip mengubah `kind` di URL lewat `navigate` (bisa di-bookmark, tombol back
  bekerja). Judul sesi menyebut kategori; pesan kosong menyebut filter dan menyediakan tombol "Semua kategori".

## 4. Laporan (`progress/lib/weakness.ts`, `Laporan.tsx`)

Ambang baru masuk ke `PROGRESS` di `config.ts`: `minKindDigests` (10), `minKindCount` (5 kesalahan per kategori), `improveRatio` (0,7).

**Kelemahan kategori**, jenis baru di union `Weakness`:

```ts
{ kind: 'mistake'; mistake: Kind; rate: number; baseline: number; count: number;
  trend: { recent: number; before: number } | null; impact: number }
```

- Himpunan data: hanya digest yang punya `cats`. Bila < `minKindDigests`, kelemahan kategori ditahan dan laporan
  menampilkan sisa game yang dibutuhkan (pola `need` yang ada).
- `rate` = total kesalahan kategori / total langkah. `baseline` = total kesalahan semua kategori **kecuali `posisi`** /
  (jumlah kategori non-`posisi` × total langkah) — rata-rata per kategori.
- Lemah bila `rate ≥ ratio × baseline` dan `count ≥ minKindCount`. `posisi` tidak pernah dievaluasi.
- `impact = (rate − baseline) × total langkah`; diurutkan bersama jenis kelemahan lain, batas `maxItems` tetap 5.

**Bukti kemajuan:**

- Untuk kategori non-`posisi` dengan ≥ 2×`trendWindow` digest berkategori, hitung `trend = { recent, before }`
  (tingkat di 10 game terbaru vs 10 sebelumnya, urut `playedAt`), untuk semua kategori, bukan hanya yang lemah.
- **Membaik**: pada jendela `before` kategori itu lemah (`before ≥ ratio × baseline`, `count ≥ minKindCount`),
  `recent ≤ improveRatio × before`, dan `recent` tidak lagi lemah. Kategori ini tidak masuk daftar kelemahan, tetapi
  muncul di bagian "Membaik".

**Tampilan `Laporan`:**

- Kartu kelemahan kategori: `KIND_LABEL`, angka, baris tren bila ada ("Garpu: 12% → 7% dalam 10 game terakhir ↓"),
  tombol "Latih kategori ini" ke `/puzzle?mode=own&kind=…`.
- Bagian "Membaik": daftar ringkas tanpa tombol.
- "Rincian kategori" (bisa dilipat): semua kategori beserta jumlahnya, tanpa grafik.
- Arah tren memakai tanda ↓/↑ dan teks "membaik/memburuk", tidak hanya warna.

## Di luar cakupan

Tren dari hasil puzzle, grafik, notifikasi, review otomatis game baru, klasifikasi ulang game yang game penuhnya sudah
terbuang, dan detektor taktik lebih dalam dari 3 ply.

## Pengujian

Pola repo: hanya `lib/` yang diuji (vitest); komponen tidak.

- `mistakeKind.test.ts`: minimal satu fixture FEN per kategori, ditambah satu kasus yang harus jatuh ke `posisi`, dan
  satu kasus urutan (garpu menang atas menggantung).
- `digest.test.ts`: `cats` terisi; jumlahnya sama dengan `errors` di `phases`; game tanpa username cocok tetap null.
- `puzzles.test.ts` / `leitner.test.ts`: `kind` terisi di `puzzlesFrom`; `dueCards` dengan filter kategori, fase,
  keduanya, dan kartu tanpa `kind`.
- `backup.test.ts`: impor lama tanpa `kind`/`cats` valid; merge memilih item yang berkategori.
- `weakness.test.ts`: kategori lemah terdeteksi; `posisi` tidak masuk baseline; digest tanpa `cats` diabaikan; tren
  benar; kategori yang membaik pindah ke "Membaik"; < `minKindDigests` menghasilkan `need`.
