import type { Color } from '@/shared/types/chess'
import { type Msg } from '@/shared/i18n'

export type DrillKind = 'middle' | 'end'
export type Drill = {
  id: string
  kind: DrillKind
  title: Msg
  /** Sasaran yang tampil terus selama bermain. */
  goal: Msg
  /** Gagasan utama posisi, tampil sebelum mulai. */
  tip: Msg
  fen: string
  /** Sisi pengguna; selalu sisi yang berjalan di `fen`. */
  color: Color
}

/**
 * Posisi middle game diambil dari akhir jalur bukaan nyata (data ECO Lichess) lalu diperiksa Stockfish: seimbang (|eval| < 1).
 * Posisi endgame adalah posisi buku teks; menang/remis teoretisnya sudah dikonfirmasi Stockfish.
 */
export const DRILLS: Drill[] = [
  {
    id: 'carlsbad', kind: 'middle', title: 'Struktur Carlsbad (Putih)', color: 'w',
    goal: 'Jalankan rencana struktur ini tanpa kehilangan keseimbangan.',
    tip: 'Pion c6 dan d5 hitam berhadapan dengan d4 putih. Putih biasanya menyerang sayap Ratu dengan b4-b5 (serangan minoritas), atau menyiapkan f3 lalu dorongan e4.',
    fen: 'r1bqrnk1/pp2bppp/2p2n2/3p2B1/3P4/2NBP3/PPQ1NPPP/R4RK1 w - - 9 11',
  },
  {
    id: 'dragon', kind: 'middle', title: 'Dragon, Serangan Yugoslavia (Hitam)', color: 'b',
    goal: 'Bertahan dari serangan raja dan cari balasan di kolom c.',
    tip: 'Putih sudah rokade panjang dan mendorong pion-h. Hitam punya Bg7 yang kuat dan kolom c terbuka: tukar kualitas dengan ...Rxc3 atau ganggu dengan ...Ne5.',
    fen: 'r1r3k1/pp1bppbp/2np1np1/q7/3NP2P/1BN1BP2/PPPQ2P1/2KR3R b - - 4 12',
  },
  {
    id: 'kid', kind: 'middle', title: "Raja India, Mar del Plata (Putih)", color: 'w',
    goal: 'Kuasai sayap Ratu sambil menahan serangan raja Hitam.',
    tip: 'Pusat terkunci. Hitam menyerang raja dengan ...f4 dan ...g5; Putih membalas di sayap Ratu dengan c5. Hitung siapa lebih cepat dan jangan lengah soal keamanan raja.',
    fen: 'r1bq1rk1/pppnn1bp/3p4/3Pp1p1/2P1Pp2/2N2P2/PP2BBPP/R2QNRK1 w - - 0 13',
  },
  {
    id: 'ruy', kind: 'middle', title: 'Ruy Lopez Tertutup (Putih)', color: 'w',
    goal: 'Manuver tanpa terburu-buru dan tunggu celah untuk dorongan pusat.',
    tip: 'Posisi tertutup: pindahkan kuda ke petak kuat (mis. lewat e3 ke f5 atau g4), jaga pion e4, dan siapkan dorongan d4-d5 atau perubahan struktur pada saat yang tepat.',
    fen: 'r3r1k1/2qbbp1p/p2p1np1/npp1p3/3PP3/2P1NN1P/PPB2PP1/R1BQR1K1 w - - 0 15',
  },
  {
    id: 'tarrasch', kind: 'middle', title: 'Pion Terisolasi di d5 (Putih)', color: 'w',
    goal: 'Tekan pion terisolasi Hitam dan tukar bidak yang menjaganya.',
    tip: 'Pion d5 hitam terisolasi. Putih untung bila menukar bidak ringan dan memblokade petak d4, lalu menekan d5. Hitam butuh aktivitas bidak untuk menebusnya.',
    fen: 'r2qr1k1/pp2bpp1/2n1bn1p/3p4/3N4/2N1B1P1/PP2PPBP/2RQ1RK1 w - - 4 13',
  },
  {
    id: 'grunfeld', kind: 'middle', title: 'Grünfeld Tukar (Putih)', color: 'w',
    goal: 'Pertahankan pusat pion dan temukan saat tepat untuk d5.',
    tip: 'Putih punya pusat e4-d4 yang besar, Hitam menekannya dari luar dengan bidak ringan dan Bg7. Selesaikan pengembangan, jaga d4, dan dorong d5 ketika menguntungkan.',
    fen: 'r2q1rk1/pp2ppbp/4b1p1/n7/3PP3/3BBP2/P3N1PP/R2Q1RK1 w - - 1 14',
  },

  {
    id: 'kqk', kind: 'end', title: 'Raja + Ratu vs Raja', color: 'w',
    goal: 'Skakmat tanpa pat.',
    tip: 'Persempit raja lawan ke tepi dengan Ratu (jarak satu langkah kuda), bawa rajamu mendekat, lalu beri skakmat. Awas pat.',
    fen: '8/8/8/8/3k4/8/8/4KQ2 w - - 0 1',
  },
  {
    id: 'krk', kind: 'end', title: 'Raja + Benteng vs Raja', color: 'w',
    goal: 'Skakmat sebelum aturan 50 langkah.',
    tip: 'Dorong raja lawan ke tepi dengan benteng sebagai pagar, majukan rajamu sampai oposisi, lalu beri skak di tepi.',
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
  },
  {
    id: 'kbbk', kind: 'end', title: 'Dua Gajah vs Raja', color: 'w',
    goal: 'Skakmat di sudut.',
    tip: 'Dua gajah berbeda warna membentuk pagar diagonal. Dorong raja lawan ke tepi lalu ke sudut, dengan rajamu ikut membantu.',
    fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',
  },
  {
    id: 'kpk', kind: 'end', title: 'Pion di Depan Raja (Raja di Petak ke-6)', color: 'w',
    goal: 'Promosikan pion dan menang.',
    tip: 'Raja putih sudah di petak keenam, di depan pionnya. Kuncinya: jaga oposisi dan jangan membuat pat, biarkan raja menuntun pion.',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
  },
  {
    id: 'opposition', kind: 'end', title: 'Oposisi: Raja + Pion', color: 'w',
    goal: 'Menang lewat oposisi dan petak kunci.',
    tip: 'Rajamu di depan pion. Rebut petak kunci di depan pion dengan oposisi, lalu dorong pion. Satu langkah salah membuat remis.',
    fen: '8/4k3/8/3K4/3P4/8/8/8 w - - 0 1',
  },
  {
    id: 'lucena', kind: 'end', title: 'Posisi Lucena', color: 'w',
    goal: 'Menang dengan "membangun jembatan".',
    tip: 'Pion di baris ke-7 dan raja terkurung di depannya. Pindahkan benteng ke baris keempat, lalu gunakan benteng sebagai tameng skak agar raja bisa keluar.',
    fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
  },
  {
    id: 'philidor', kind: 'end', title: 'Posisi Philidor (Hitam)', color: 'b',
    goal: 'Tahan remis.',
    tip: 'Pertahanan klasik: benteng tetap di baris ke-6 selama pion putih belum maju melewatinya, lalu pindah ke belakang dan beri skak dari jauh.',
    fen: '4k3/8/r7/3PK3/8/8/8/7R b - - 0 1',
  },
]

export const drillsOf = (kind: DrillKind) => DRILLS.filter((d) => d.kind === kind)
export const drillById = (id: string | undefined) => DRILLS.find((d) => d.id === id)
