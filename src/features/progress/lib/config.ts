/** Semua ambang laporan; ubah di sini, bukan di logika. */
export const PROGRESS = {
  maxDigests: 200,
  minDigests: 5,
  maxItems: 5,
  /** Tingkat kesalahan minimal x kali rata-rata agar dianggap lemah. */
  ratio: 1.5,
  minPhaseMoves: 40,
  minOpeningGames: 3,
  maxOpeningScore: 0.4,
  /** Titik keluar teori yang lebih dalam dari ini tidak dicatat. */
  exitMaxPly: 16,
  /** Tren akurasi: rata-rata N game terakhir dibanding N sebelumnya; butuh 2N game. */
  trendWindow: 10,
} as const
