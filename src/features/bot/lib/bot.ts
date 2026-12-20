import { Chess } from 'chess.js'

export const ELO = { min: 400, max: 3000, step: 100, start: 1200 }
/** Batas bawah pembatas ELO bawaan Stockfish. */
const ENGINE_MIN = 1320

/**
 * Peluang bot melangkah asal (0 mulai 1320, 0.7 di 400).
 * ponytail: tiruan kasar untuk ELO rendah; setel 0.7 atau kurvanya bila terasa terlalu kuat/lemah.
 */
export const randomChance = (elo: number) => (Math.max(0, ENGINE_MIN - elo) / (ENGINE_MIN - ELO.min)) * 0.7

export async function botMove(fen: string, elo: number, engineMove: () => Promise<string>, rng: () => number = Math.random): Promise<string> {
  if (rng() >= randomChance(elo)) return engineMove()
  const moves = new Chess(fen).moves({ verbose: true })
  return moves[Math.floor(rng() * moves.length)].lan
}
