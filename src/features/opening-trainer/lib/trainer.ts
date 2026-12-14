import { Chess } from 'chess.js'
import type { Eco } from '@/features/openings'
import type { Color } from '@/shared/types/chess'

export type StepResult = 'bersih' | 'petunjuk' | 'salah'
export type Judgement = 'benar' | 'teori-lain' | 'luar-teori'

export type TrainerState = {
  /** Seluruh jalur dalam UCI. */
  line: string[]
  userColor: Color
  /** Jumlah langkah yang sudah dimainkan (0..line.length). */
  ply: number
  /** Tingkat petunjuk pada langkah pengguna saat ini; direset tiap langkah. */
  hintLevel: 0 | 1 | 2
  /** Jumlah salah langkah pada langkah pengguna saat ini. */
  wrong: number
  /** Satu hasil per langkah pengguna yang sudah selesai. */
  results: StepResult[]
}

export const parseUci = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

export const startTrainer = (line: string[], userColor: Color): TrainerState => ({
  line, userColor, ply: 0, hintLevel: 0, wrong: 0, results: [],
})

export const isFinished = (s: TrainerState) => s.ply >= s.line.length
/** Ply genap = giliran putih. */
export const isUserTurn = (s: TrainerState) => !isFinished(s) && (s.ply % 2 === 0 ? 'w' : 'b') === s.userColor
export const opponentMove = (s: TrainerState) => (!isFinished(s) && !isUserTurn(s) ? s.line[s.ply] : null)
export const expectedMove = (s: TrainerState) => (isUserTurn(s) ? s.line[s.ply] : null)

export function fenAt(s: TrainerState): string {
  const chess = new Chess()
  for (const u of s.line.slice(0, s.ply)) chess.move(parseUci(u))
  return chess.fen()
}

export function judge(s: TrainerState, uci: string, eco: Pick<Eco, 'nextMoves'>): Judgement {
  if (uci === expectedMove(s)) return 'benar'
  const epd = fenAt(s).split(' ').slice(0, 4).join(' ')
  return eco.nextMoves(epd).includes(uci) ? 'teori-lain' : 'luar-teori'
}

const advance = (s: TrainerState, result: StepResult): TrainerState => ({
  ...s, ply: s.ply + 1, hintLevel: 0, wrong: 0, results: [...s.results, result],
})

export const playOpponent = (s: TrainerState): TrainerState =>
  opponentMove(s) === null ? s : { ...s, ply: s.ply + 1 }

export const playCorrect = (s: TrainerState): TrainerState =>
  !isUserTurn(s) ? s : advance(s, s.wrong > 0 ? 'salah' : s.hintLevel > 0 ? 'petunjuk' : 'bersih')

export const playWrong = (s: TrainerState): TrainerState => (!isUserTurn(s) ? s : { ...s, wrong: s.wrong + 1 })

export const askHint = (s: TrainerState): TrainerState =>
  !isUserTurn(s) ? s : { ...s, hintLevel: Math.min(2, s.hintLevel + 1) as 1 | 2 }

/** "Tampilkan langkah": memainkan langkah yang benar dan menghitungnya sebagai salah. */
export const reveal = (s: TrainerState): TrainerState => (!isUserTurn(s) ? s : advance(s, 'salah'))

export function summary(s: TrainerState) {
  const count = (r: StepResult) => s.results.filter((x) => x === r).length
  return {
    total: s.results.length,
    bersih: count('bersih'),
    petunjuk: count('petunjuk'),
    salah: count('salah'),
    wrongSteps: s.results.flatMap((r, i) => (r === 'salah' ? [i] : [])),
  }
}

/** Ply 0-based dari langkah pengguna ke-`step`. */
export const userStepPly = (s: TrainerState, step: number) => (s.userColor === 'w' ? 0 : 1) + 2 * step

/** SAN dari langkah `line[ply]` dalam konteks langkah-langkah sebelumnya. */
export function sanAt(line: string[], ply: number): string {
  const chess = new Chess()
  for (const u of line.slice(0, ply)) chess.move(parseUci(u))
  return chess.move(parseUci(line[ply])).san
}

export const sanOf = (fen: string, uci: string): string => new Chess(fen).move(parseUci(uci)).san
