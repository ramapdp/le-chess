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
    id: 'najdorf', kind: 'middle', title: 'Najdorf, Serangan Inggris (Putih)', color: 'w',
    goal: 'Serang raja Hitam lebih cepat daripada serangannya.',
    tip: 'Rokade berlawanan: dorong g5 dan h4 untuk membuka sayap Raja, tetapi awasi ...b4 yang mengusir kudamu di c3.',
    fen: 'r2q1rk1/3nbppp/p2pbn2/1p2p3/4P1P1/1NN1BP2/PPPQ3P/2KR1B1R w - - 0 12',
  },
  {
    id: 'sveshnikov', kind: 'middle', title: 'Sisilia Sveshnikov (Hitam)', color: 'b',
    goal: 'Manfaatkan pasangan gajah dan inisiatif.',
    tip: 'Kuda putih di d5 kuat. Siapkan ...Bg5 untuk mengaktifkan gajah, lalu dorongan ...f5 menyerang pusat.',
    fen: 'r1bq1rk1/5ppp/p1np1b2/1p1Np3/4P3/2P5/PPN2PPP/R2QKB1R b KQ - 2 12',
  },
  {
    id: 'french', kind: 'middle', title: 'Prancis Maju (Hitam)', color: 'b',
    goal: 'Tekan sayap Ratu dan gerogoti pusat Putih.',
    tip: 'Pion c4 mengunci sayap Ratu dan kuda menuju b3. Kembangkan dulu, lalu serang ujung rantai pion dengan ...f6.',
    fen: 'r1b1kbnr/pp3ppp/1q2p3/n2pP3/2pP4/P1P2N2/1P1N1PPP/1RBQKB1R b Kkq - 3 8',
  },
  {
    id: 'caro', kind: 'middle', title: 'Caro-Kann Maju (Hitam)', color: 'b',
    goal: 'Selesaikan pengembangan dan patahkan pusat.',
    tip: 'Gajah terang sudah di luar rantai pion. Bawa kuda e7 ke g6 atau c8, lalu dorong ...c5 pada waktu yang tepat.',
    fen: 'r2qkb1r/pp1nnpp1/2p1p2p/3pPb2/3P4/1N3N2/PPP1BPPP/R1BQ1RK1 b kq - 1 8',
  },
  {
    id: 'hanging', kind: 'middle', title: 'Pion Gantung (Hitam)', color: 'b',
    goal: 'Jaga pion c5 dan d5 sambil tetap aktif.',
    tip: 'Pion c5 dan d5 memberi ruang tetapi bisa jadi sasaran. Dukung dengan benteng, jangan majukan salah satunya tanpa alasan.',
    fen: 'rnr3k1/p3qpp1/1p2b2p/2pp4/3P4/Q3PN2/PP2BPPP/2R1K2R b K - 3 14',
  },
  {
    id: 'benoni', kind: 'middle', title: 'Benoni Modern (Hitam)', color: 'b',
    goal: 'Cari permainan aktif di sayap Ratu.',
    tip: 'Mayoritas pion sayap Ratu adalah senjatamu: siapkan ...a6 dan ...b5. Tekan e4 lewat benteng dan Bg7, waspadai dorongan e5.',
    fen: 'rnbqr1k1/pp3pbp/3p1np1/2pP4/4P3/2N5/PP1NBPPP/R1BQ1RK1 b - - 7 10',
  },
  {
    id: 'benko', kind: 'middle', title: 'Gambit Benko (Putih)', color: 'w',
    goal: 'Pertahankan keunggulan satu pion.',
    tip: 'Hitam menekan lewat kolom a dan b serta Bg7. Lindungi b2 dan a2, lalu pusatkan permainan dengan e5 saat siap.',
    fen: 'r2q1rk1/3nppbp/3p1np1/2pP4/4P3/2N2NP1/PP3PKP/R1BQ3R w - - 3 12',
  },
  {
    id: 'italian', kind: 'middle', title: 'Italia Lambat (Putih)', color: 'w',
    goal: 'Bangun serangan pelan-pelan di sayap Raja.',
    tip: 'Manuver kuda f1 ke g3 atau e3, tukar gajah terang bila menguntungkan, dan siapkan d4 setelah semua bidak berkembang.',
    fen: 'r2qr1k1/bpp2pp1/p1npbn1p/4p3/4P3/1BPP1N1P/PP3PP1/R1BQRNK1 w - - 4 12',
  },
  {
    id: 'berlin', kind: 'middle', title: 'Berlin Tanpa Ratu (Putih)', color: 'w',
    goal: 'Gunakan mayoritas pion sayap Raja.',
    tip: 'Raja Hitam tidak bisa rokade dan punya pion ganda, tetapi punya pasangan gajah. Majukan pion sayap Raja dengan hati-hati.',
    fen: 'r1b1kb1r/ppp2ppp/2p5/4Pn2/8/2N2N2/PPP2PPP/R1B2RK1 w - - 2 10',
  },
  {
    id: 'nimzo', kind: 'middle', title: 'Nimzo-India Sämisch (Putih)', color: 'w',
    goal: 'Serang sayap Raja sebelum c4 jatuh.',
    tip: 'Hitam mengincar pion ganda c4 dengan ...Ba6 dan ...Na5. Balas dengan f4, lalu angkat benteng ke sayap Raja.',
    fen: 'r2qnrk1/p2p1ppp/bpn1p3/2p5/2PPP3/P1PB4/4NPPP/R1BQ1RK1 w - - 3 11',
  },
  {
    id: 'catalan', kind: 'middle', title: 'Catalan (Hitam)', color: 'b',
    goal: 'Bebaskan posisi dengan dorongan ...c5.',
    tip: 'Gajah putih di g2 menekan diagonal panjang. Siapkan ...Nbd7 dan ...c5 agar gajah b7 ikut bermain.',
    fen: 'rn1q1rk1/1bp1bppp/p3pn2/1p6/3P4/5NP1/PPQBPPBP/RN3RK1 b - - 3 10',
  },
  {
    id: 'hedgehog', kind: 'middle', title: 'Melawan Hedgehog (Putih)', color: 'w',
    goal: 'Pertahankan keunggulan ruang.',
    tip: 'Hitam menunggu di belakang tiga barisnya. Cegah ...b5 dan ...d5, tempatkan bidak dengan baik, jangan terburu-buru.',
    fen: 'r2qk2r/1b1nbppp/pp1ppn2/8/2PQ4/1PN2NP1/P3PPBP/R1BR2K1 w kq - 1 11',
  },
  {
    id: 'stonewall', kind: 'middle', title: 'Melawan Stonewall Belanda (Putih)', color: 'w',
    goal: 'Kuasai petak gelap, terutama e5.',
    tip: 'Tukar gajah gelap Hitam lewat Qc1 dan Ba3, lalu tempatkan kuda di e5.',
    fen: 'rnb2rk1/pp2q1pp/2pbpn2/3p1p2/2PP4/1P3NP1/PB2PPBP/RN1Q1RK1 w - - 3 9',
  },
  {
    id: 'maroczy', kind: 'middle', title: 'Ikatan Maróczy (Putih)', color: 'w',
    goal: 'Cekik dorongan bebas Hitam.',
    tip: 'Pion c4 dan e4 mencegah ...d5 dan ...b5. Hindari pertukaran yang melegakan Hitam, misalnya dengan Nc2.',
    fen: 'r2q1rk1/pp1bppbp/2np1np1/8/2PNP3/2N1B3/PP2BPPP/R2Q1RK1 w - - 2 10',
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
  {
    id: 'kbnk', kind: 'end', title: 'Gajah + Kuda vs Raja', color: 'w',
    goal: 'Skakmat di sudut yang sewarna gajah.',
    tip: 'Mat tersulit. Giring raja ke tepi, lalu ke sudut gelap (a1 atau h8). Ketiga bidakmu harus bekerja bersama.',
    fen: '8/8/8/4k3/8/8/8/1NB1K3 w - - 0 1',
  },
  {
    id: 'square', kind: 'end', title: 'Aturan Kotak Pion', color: 'w',
    goal: 'Promosikan pion dan menang.',
    tip: 'Bayangkan kotak dari pion sampai petak promosi. Bila raja lawan tidak bisa masuk ke kotak itu, pion berlari sendiri.',
    fen: '8/8/7k/8/P7/8/8/7K w - - 0 1',
  },
  {
    id: 'qvp', kind: 'end', title: 'Ratu vs Pion di Baris ke-7', color: 'w',
    goal: 'Hentikan pion lalu menang.',
    tip: 'Beri skak sampai raja Hitam terpaksa berdiri di depan pionnya, pakai tempo itu untuk mendekatkan rajamu, lalu ulangi.',
    fen: '7Q/8/8/8/K7/8/3pk3/8 w - - 0 1',
  },
  {
    id: 'qvr', kind: 'end', title: 'Ratu vs Benteng (Philidor)', color: 'w',
    goal: 'Rebut benteng atau skakmat.',
    tip: 'Manuver ratu sampai posisi yang sama muncul dengan Hitam yang harus melangkah. Benteng terpaksa menjauh, lalu garpu.',
    fen: '1k6/1r6/2K5/Q7/8/8/8/8 w - - 0 1',
  },
  {
    id: 'rvp', kind: 'end', title: 'Benteng vs Pion', color: 'w',
    goal: 'Tahan pion dan menang.',
    tip: 'Posisikan benteng agar raja Hitam terpaksa menghalangi pionnya sendiri, lalu dekatkan rajamu. Awasi promosi menjadi kuda.',
    fen: '8/8/8/8/8/1kp5/8/4K2R w - - 0 1',
  },
  {
    id: 'cutoff', kind: 'end', title: 'Benteng Memotong Raja', color: 'w',
    goal: 'Promosikan pion dan menang.',
    tip: 'Selama bentengmu memotong raja Hitam dari kolom pion, majukan raja dan pion. Berlindunglah dari skak di belakang pionmu.',
    fen: '2k5/8/8/3KP3/8/8/r7/3R4 w - - 0 1',
  },
  {
    id: 'outside', kind: 'end', title: 'Pion Bebas Jauh', color: 'w',
    goal: 'Ubah pion jauh menjadi kemenangan.',
    tip: 'Pion a adalah umpan. Saat raja Hitam pergi menangkapnya, rajamu masuk memakan pion sayap Raja.',
    fen: '8/5ppp/8/P2k4/8/4K3/5PPP/8 w - - 0 1',
  },
  {
    id: 'breakthrough', kind: 'end', title: 'Terobosan Tiga Pion', color: 'w',
    goal: 'Promosikan pion dan menang.',
    tip: 'Raja Hitam terlalu jauh. Korbankan dua pion agar satu lolos: mulai dari pion tengah.',
    fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
  },
  {
    id: 'wrongbishop', kind: 'end', title: 'Gajah Salah Warna (Hitam)', color: 'b',
    goal: 'Tahan remis.',
    tip: 'Gajah putih tidak bisa menguasai h8. Tetap di sudut itu dan jangan terpancing keluar.',
    fen: '7k/8/8/6KP/8/8/4B3/8 b - - 0 1',
  },
  {
    id: 'oppbishop', kind: 'end', title: 'Gajah Beda Warna (Hitam)', color: 'b',
    goal: 'Tahan remis.',
    tip: 'Blokade pion di petak yang tidak bisa diserang gajah putih, dan jaga tekanan gajahmu pada pion.',
    fen: '8/4k3/8/3P4/3K4/2B5/6b1/8 b - - 0 1',
  },
  {
    id: 'rookpawn', kind: 'end', title: 'Pion Tepi (Hitam)', color: 'b',
    goal: 'Tahan remis.',
    tip: 'Pion di kolom a sulit dipromosikan. Jaga petak c7 dan c8 agar raja putih terkurung di depan pionnya sendiri.',
    fen: '2k5/8/K7/P7/8/8/8/8 b - - 0 1',
  },
  {
    id: 'holdopp', kind: 'end', title: 'Bertahan dengan Oposisi (Hitam)', color: 'b',
    goal: 'Tahan remis.',
    tip: 'Tetap di depan pion. Ambil oposisi saat raja putih maju, dan mundur lurus ke belakang saat terpaksa.',
    fen: '8/4k3/8/8/4P3/4K3/8/8 b - - 0 1',
  },
  {
    id: 'vancura', kind: 'end', title: 'Posisi Vancura (Hitam)', color: 'b',
    goal: 'Tahan remis.',
    tip: 'Serang pion a dari samping dengan benteng. Saat raja putih melindunginya, beri skak beruntun, lalu kembali mengintai.',
    fen: 'R7/6k1/P4r2/8/2K5/8/8/8 b - - 0 1',
  },
  {
    id: 'reti', kind: 'end', title: 'Studi Réti', color: 'w',
    goal: 'Tahan remis.',
    tip: 'Tampak mustahil, tetapi raja bisa mengejar dua tujuan sekaligus: berjalan diagonal mendekati pion h dan pion c.',
    fen: '7K/8/k1P5/7p/8/8/8/8 w - - 0 1',
  },
  {
    id: 'knightpawn', kind: 'end', title: 'Kuda Menahan Pion', color: 'w',
    goal: 'Tahan remis.',
    tip: 'Jaga rajamu di depan pion dan gunakan kuda untuk mengawasi petak masuk raja Hitam.',
    fen: '8/8/8/8/1k6/1p6/8/1K1N4 w - - 0 1',
  },
]

export const drillsOf = (kind: DrillKind) => DRILLS.filter((d) => d.kind === kind)
export const drillById = (id: string | undefined) => DRILLS.find((d) => d.id === id)
