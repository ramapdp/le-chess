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
  /** Digest berkategori minimal sebelum kelemahan kategori dihitung. */
  minKindDigests: 10,
  /** Kesalahan minimal dalam satu kategori agar bisa disebut lemah. */
  minKindCount: 5,
  /** Kategori "membaik" bila tingkat terbaru <= improveRatio x tingkat sebelumnya. */
  improveRatio: 0.7,
} as const
