# le-chess: Latihan Bukaan Interaktif dengan Coach

Tanggal: 2026-12-14
Status: Draf untuk ditinjau
Dokumen terkait: `2026-12-14-openings-home-design.md` (data ECO, explorer, beranda), `2026-11-19-openings-design.md` (spec penuh; bagian 6 memuat repertoar dan latihan Leitner yang tetap ditunda), `2026-11-19-game-analysis-design.md`

## 1. Tujuan dan batas

Explorer saat ini pasif: pengguna melihat daftar langkah lalu mengeklik. Slice ini menambah **latihan jalur bukaan** bergaya pelatih: pengguna memilih satu bukaan, memainkan langkahnya sendiri di papan, lawan membalas otomatis sesuai jalur, dan coach memberi umpan balik pada setiap langkah.

**Termasuk**
1. Halaman `/latihan`: pemilih bukaan (pencarian dan keluarga bukaan) dan sesi latihan.
2. Mesin sesi murni (`trainer`) dan pembuat pesan coach (`coach`).
3. Evaluasi Stockfish untuk langkah di luar teori, dengan label dan penurunan peluang menang yang sama dengan review.
4. Petunjuk bertahap dan "Tampilkan langkah".
5. Layar akhir berisi ringkasan.
6. Data jalur `public/eco-lines.json`, tautan "Latihan" di header, dan kartu ketiga di beranda.

**Di luar cakupan (ditunda)**
- Penyimpanan kemajuan dan penjadwalan Leitner (slice repertoar; tidak ada yang ditulis ke localStorage di slice ini).
- Lawan yang memilih cabang berbeda tiap sesi. Satu sesi = satu jalur lurus.
- Lanjut bermain bebas melawan Stockfish setelah teori habis.
- Penjelasan teori dalam teks. Pesan coach hanya memakai nama bukaan, label, angka, dan notasi langkah; tidak ada penjelasan karangan.

## 2. Alur pengguna

1. **Pilih bukaan** (`/latihan` tanpa parameter):
   - Kolom pencarian atas nama dan kode ECO, tidak peka huruf besar-kecil dan tanda diakritik ("kadas" menemukan "Kádas").
   - Daftar **keluarga** bukaan (149 di data saat ini), diurutkan menurut jumlah varian (Sicilian Defense terbanyak). Memilih keluarga membuka daftar variannya (hanya satu keluarga terbuka sekaligus). Pencarian menampilkan maksimal 50 hasil beserta jumlah totalnya. Tiap varian adalah satu jalur latihan: nama, kode ECO, dan jumlah ply. Nama kembar (data memuat 3.865 baris dengan 3.177 nama unik) dibedakan oleh jumlah ply.
   - Pilihan warna: **Putih**, **Hitam**, atau **Otomatis** (sisi yang memainkan langkah terakhir jalur; untuk jalur satu ply adalah putih). Varian yang tidak memberi pengguna satu langkah pun untuk warna terpilih dinonaktifkan.
2. **Sesi** (`/latihan?line=<id>&color=<w|b>`; `line` di luar jangkauan memunculkan "Bukaan tidak ditemukan." dengan tautan ke pemilih, sedangkan `line` yang bukan bilangan bulat tak negatif dan `color` tak valid dibuang oleh `validateSearch`, sehingga pemilih atau warna Otomatis dipakai. `validateSearch` harus mengembalikan kunci secara eksplisit sebagai `undefined`, karena search rute anak digabung dengan search induk): papan interaktif menghadap warna pengguna dan panel coach (di HP berada di bawah papan).
   - Langkah lawan dimainkan otomatis dengan jeda sekitar 600 ms. Bila pengguna Hitam, langkah putih pertama dimainkan otomatis saat sesi dimulai.
   - Panel coach: nama dan kode ECO bukaan yang sedang dicapai (`identify` atas langkah yang sudah dimainkan), "Langkah ke-n dari N", pesan coach terbaru, tombol **Petunjuk**, **Tampilkan langkah**, dan **Mulai ulang**.
3. **Layar akhir:** hitungan hasil per langkah (bagian 4), daftar langkah yang salah, dan tombol **Latih lagi**, **Pilih bukaan lain**, **Buka explorer**. Tautan hanya membuka `/openings` (explorer belum punya state di URL).
4. **Parameter tidak valid** (`line` bukan bilangan atau di luar jangkauan): pesan singkat dan tautan kembali ke pemilih. Tidak ada crash. `color` yang tidak ada atau bukan `w`/`b` dianggap **Otomatis**. Bila warna terpilih tidak memberi pengguna satu langkah pun (mis. Hitam pada jalur satu ply), dipakai Otomatis juga.

## 3. Data jalur

Skrip build yang sama (`npm run build-eco`) menulis berkas kedua dari baris TSV yang sama:

```jsonc
// public/eco-lines.json
{ "version": 1, "lines": [["A00", "Amar Opening", "1. Nh3"], ["A00", "Amar Opening: Paris Gambit", "1. Nh3 d5 2. g3 e5 3. f4"] /* ... */] }
```

- Urutan = urutan baris TSV (a sampai e). **Id jalur = indeks** di larik `lines`, karena nama tidak unik. Data dipin ke satu commit sumber, jadi indeks stabil. Perubahan data sumber yang menggeser indeks hanya mematahkan tautan lama, bukan data pengguna (tidak ada yang disimpan).
- Hanya dimuat di `/latihan` (`loadEcoLines()`, satu kali per sesi, kegagalan tidak disimpan, sama seperti `loadEco`). Explorer dan review tidak bertambah berat. Ukuran terukur: 425.956 byte mentah, ±55 KB gzip (perkiraan awal 250 KB terlalu rendah).
- UCI jalur dihitung dari PGN dengan `chess.js` hanya saat sesi dimulai, untuk satu jalur terpilih.
- `familyOf(name)` = teks sebelum `:` pertama (atau seluruh nama bila tidak ada `:`).

## 4. Mesin sesi (`features/opening-trainer/lib/trainer.ts`, fungsi murni)

```ts
type StepResult = 'bersih' | 'petunjuk' | 'salah'
type Judgement = 'benar' | 'teori-lain' | 'luar-teori'

type TrainerState = {
  line: string[]            // UCI seluruh jalur
  userColor: 'w' | 'b'
  ply: number               // jumlah langkah yang sudah dimainkan (0..line.length)
  hintLevel: 0 | 1 | 2      // reset tiap langkah pengguna
  wrong: number             // salah langkah pada langkah pengguna saat ini
  results: StepResult[]     // satu per langkah pengguna yang sudah selesai
}
```

Fungsi (semuanya mengembalikan keadaan baru, tidak mengubah masukan):
- `startTrainer(line, userColor)`, `isFinished(s)`, `isUserTurn(s)`.
- `opponentMove(s): string | null` (langkah otomatis bila giliran lawan), `expectedMove(s): string | null` (langkah jalur pada giliran pengguna), `fenAt(s)`.
- `judge(s, uci, eco: Pick<Eco, 'nextMoves'>): Judgement`: `benar` bila sama dengan `expectedMove`; `teori-lain` bila ada di `eco.nextMoves(epd posisi sekarang)`; selain itu `luar-teori`.
- `playOpponent(s)`, `playCorrect(s)`, `playWrong(s)`, `askHint(s)`, `reveal(s)`.
- `summary(s): { total; bersih; petunjuk; salah; wrongSteps: number[] }`.

Aturan hasil per langkah pengguna:
- **bersih:** benar pada percobaan pertama, tanpa petunjuk.
- **petunjuk:** benar setelah memakai petunjuk, tanpa salah langkah.
- **salah:** minimal satu `playWrong`, atau memakai `reveal`. (Salah langkah menang atas petunjuk.)
- `reveal` memainkan langkah yang benar dan menandai langkah itu `salah`.
- `askHint`: tingkat 1 menyorot petak asal langkah yang benar, tingkat 2 menggambar panahnya. Pemanggilan ketiga dan seterusnya tetap di tingkat 2.
- `playCorrect`, `reveal`, dan `playOpponent` memajukan `ply`; `playCorrect` dan `reveal` juga mencatat hasil dan mereset `hintLevel` dan `wrong`.

## 5. Coach

### 5.1 Pesan (`coach.ts`, `coachMessage(event): string`)

Templat tetap berbahasa Indonesia untuk tiap peristiwa:

| Peristiwa | Isi |
|---|---|
| mulai | nama bukaan dan jumlah langkah yang dilatih |
| benar | "Benar: Nf3." |
| teori lain | "Nc3 juga langkah teori (Vienna Game), tetapi bukan jalur ini. Coba lagi." (nama dari `openingAt` posisi hasil langkah, dihilangkan bila tidak bernama) |
| di luar teori, dinilai | "h5 keluar dari teori. Stockfish menilainya Mistake (peluang menang turun ±14%). Langkah yang lebih baik: Nf3." |
| di luar teori, langkah terbaik engine | "Langkah kuat menurut Stockfish, tetapi bukan teori jalur ini." |
| di luar teori, engine tidak tersedia | "Bukan langkah teori. Coba lagi." |
| petunjuk | tingkat 1: "Coba gerakkan bidak di petak yang disorot." Tingkat 2: "Langkahnya ditunjukkan panah." |
| tampilkan langkah | "Langkah jalur ini: Nf3." |
| selesai | ringkasan dan nama bukaan akhir |

Pesan tidak pernah membocorkan langkah jalur yang benar kecuali lewat petunjuk tingkat 2 dan "Tampilkan langkah".

### 5.2 Evaluasi Stockfish (`evaluate.ts`)

```ts
evaluateDeviation(engine: Engine, fenBefore: string, uci: string):
  Promise<{ label: MoveLabel; loss: number; best: string /* SAN */; isBest: boolean } | null>
```

- Dua analisis di depth `CONFIG.depth.min` (12), `multiPv: 1`: posisi sebelum langkah (untuk langkah terbaik dan eval awal) dan posisi sesudahnya.
- `loss = moveLoss(evalBefore, evalAfter, warna)`, `label = baseLabel(loss, isBest)`. Fungsi ini dan `LABEL_META` dipakai ulang dari `game-review` (diekspor lewat `game-review/index.ts`), sehingga angka dan label identik dengan review.
- Galat engine (selain `AbortError`) menghasilkan `null`. `AbortError` diteruskan agar pembatalan terdeteksi pemanggil.

### 5.3 Siklus hidup engine

- Dibuat **malas** (`createBrowserEngine`) saat langkah di luar teori pertama; dipakai ulang; `dispose()` saat halaman ditinggalkan. Sesi tanpa salah tidak pernah memuat engine.
- Selama lawan melangkah atau coach menilai, papan dikunci (`dests` kosong) dan pesan "Coach sedang menilai…" tampil.
- "Mulai ulang" dan meninggalkan halaman memanggil `engine.stop()`. Hasil evaluasi yang datang terlambat (token sesi sudah berganti) diabaikan.
- `whenVisible` dipakai sebelum menilai, sama dengan review, agar tab tersembunyi tidak membakar baterai.

## 6. Papan

`Board` sudah mendukung mode interaktif. Penambahan: prop `highlight?: string` (petak) untuk petunjuk tingkat 1, digambar sebagai lingkaran lewat `drawable.autoShapes`. Panah petunjuk tingkat 2 memakai prop `bestMove` yang ada. Promosi pada papan latihan selalu menjadi ratu (jalur ECO tidak memuat promosi bawah), sama dengan explorer.

## 7. Struktur berkas

```
public/eco-lines.json                               (baru, dikomit)
scripts/build-eco.mjs                               (ubah) juga menulis eco-lines.json
src/features/openings/lib/buildEco.ts               (ubah) buildLines(rows)
src/shared/components/board/Board.tsx               (ubah) prop highlight
src/features/game-review/index.ts                   (ubah) ekspor moveLoss, baseLabel, LABEL_META
src/features/opening-trainer/
  index.ts
  lib/lines.ts, lines.test.ts                       loadEcoLines, familyOf, groupFamilies, searchLines
  lib/trainer.ts, trainer.test.ts
  lib/coach.ts, coach.test.ts
  lib/evaluate.ts, evaluate.test.ts
  components/LinePicker.tsx, TrainingSession.tsx, CoachPanel.tsx, TrainingSummary.tsx
src/routes/latihan.tsx                              (baru) validateSearch { line?: number; color?: 'w' | 'b' }
src/shared/components/SiteHeader.tsx                (ubah) tautan Latihan
src/features/home/components/Home.tsx               (ubah) kartu ketiga
src/styles/theme.css                                (ubah) gaya picker dan panel coach
```

## 8. Pengujian

- **`trainer`:** mulai sebagai putih dan sebagai hitam (langkah otomatis pertama); semua langkah benar menghasilkan semua `bersih`; salah lalu benar menghasilkan `salah`; petunjuk lalu benar menghasilkan `petunjuk`; salah dan petunjuk sekaligus menghasilkan `salah`; `hintLevel` naik sampai 2 dan reset tiap langkah; `reveal` menandai `salah` dan maju; `judge` membedakan `benar`, `teori-lain`, dan `luar-teori` pada data ECO nyata; `summary` dan `wrongSteps`; jalur satu ply.
- **`coach`:** tiap templat, termasuk nama bukaan yang tidak ada dan engine tidak tersedia.
- **`evaluate`:** engine palsu untuk tiap label (ambang dari `CONFIG.thresholds`), langkah terbaik engine di luar teori (`isBest`), eval berupa `mate`, galat engine menghasilkan `null`, `AbortError` diteruskan.
- **`lines`:** `familyOf` (dengan dan tanpa `:`), pencarian dengan diakritik dan kode ECO, `groupFamilies` terurut menurut jumlah varian; data nyata: 149 keluarga, Sicilian Defense terbanyak, dan `eco-lines.json` cocok persis dengan hasil build dari TSV (seperti tes kesegaran `eco.json`). Tes build memastikan tiap PGN di `lines` legal.
- **UI diperiksa di browser:** pilih jalur lewat pencarian dan lewat keluarga; main benar sampai selesai sebagai putih; salah langkah di luar teori (pesan Stockfish muncul, langkah dikembalikan); langkah teori lain; petunjuk dua tingkat; "Tampilkan langkah"; sebagai hitam dengan langkah otomatis pertama; "Mulai ulang"; layar akhir dan tombolnya; `?line` tidak valid; engine diblokir (pesan turun tanpa label); pilihan warna yang memberi nol langkah dinonaktifkan.

## 9. Risiko

1. **Kualitas jalur ECO sebagai bahan latihan.** Sebagian jalur adalah nama varian langka dengan satu cabang. Pemilih menampilkan jumlah ply dan urutan keluarga menurut jumlah varian agar jalur populer mudah ditemukan; kurasi manual ditunda.
2. **Waktu tunggu Stockfish di HP** saat langkah di luar teori. Depth 12 dipilih karena hasil ukur review menunjukkan sekitar 1 detik untuk 34 posisi di desktop; waktu di HP belum diukur dan dicatat pada catatan kalibrasi bila lambat. Di desktop, penilaian pertama (engine dimuat saat itu juga) tampil di layar dalam kurang dari sekitar 1 detik dan selesai sebelum 3 detik; angka yang lebih tepat belum ada karena alat uji browser tidak dapat mengukur selang tersebut.
3. **Ukuran dan waktu muat `eco-lines.json`** di HP. Dimuat hanya di `/latihan`; bila terlalu besar, dipisah per huruf ECO.
4. **Pengalaman sentuh di papan latihan** (ketuk dua kali versus seret) perlu dicoba di HP nyata, sama dengan risiko explorer.
5. **Id jalur berupa indeks** rapuh terhadap pembaruan data sumber. Diterima karena tidak ada data pengguna yang menunjuk id; berubah menjadi masalah bila repertoar tersimpan nanti, dan saat itu id dibuat dari isi langkah, bukan indeks.
