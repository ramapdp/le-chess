# Catatan pengukuran dan kalibrasi: review game

Tanggal: 2026-12-14. Terkait plan `docs/superpowers/plans/2026-12-14-game-review-slice.md`, Tugas 12.

## Sudah diukur (desktop)

Chrome desktop, 6 core, Stockfish 19 lite single-thread di Web Worker, Opera Game (33 ply, 34 posisi), `multiPv: 2`.

| Depth | Waktu total (2 kali ukur) |
|---|---|
| 12 | 1,03 dan 0,83 detik |
| 14 | 4,95 dan 4,39 detik |

Hasil depth 14: akurasi putih 89.0, hitam 79.8. Pada depth 12 (uji di Node): putih 90.4, hitam 80.3.

Label yang terlihat di Opera Game: `10. Nxb5`, `12. O-O-O`, `14. Rd1`, `16. Qb8+` berlabel Great.
`16. Qb8+` tidak Brilliant karena sebelum langkah itu engine sudah melihat `mate 2` (win% 100), jadi syarat "belum menang telak" (< 90) gugur. Sesuai spec. Kandidat kalibrasi bila game lain menunjukkan pola serupa.

Catatan depth rendah: pada depth 10, `15. Bxd7+` berlabel Blunder padahal langkah kuat; pada depth 12 dan 14 tidak. **Sudah ditangani:** UI membatasi depth 12-30 (`CONFIG.depth.min/max`, `clampDepth`). Bandingkan antar depth saat kalibrasi.

## Belum dilakukan (butuh perangkat dan game Anda)

- [ ] Ukur waktu di iPhone (Safari) dan HP Android: jalankan `npm run dev -- --host`, buka `http://<IP-laptop>:3000`. Catat model, depth 12 dan 14, waktu, suhu, perilaku saat layar dikunci atau tab disembunyikan, dan pesan galat bila engine gagal dimuat.
- [ ] Unduh sekitar 20 game Anda dari chess.com (Archive atau Game Review, Download PGN), campuran rapid/blitz dan menang/kalah.
- [ ] Bandingkan label dengan Game Review chess.com. Fokus: label dasar sebagian besar sama; Brilliant dan Great hampir tidak boleh salah positif; Miss hanya muncul setelah kesalahan lawan.
- [ ] Bila selisih konsisten, setel hanya lewat `src/features/game-review/lib/config.ts`, lalu `npm test`.
- [ ] Perbarui spec game-analysis bagian 7 (perkiraan waktu) dan bagian 10 (risiko 3 dan 6) dengan hasilnya.

## Temuan saat verifikasi di browser

Dua temuan awal (daftar langkah tidak menggulir ke langkah aktif; bar progres memakai warna hijau bawaan browser) sudah diperbaiki dan dicek di browser.
