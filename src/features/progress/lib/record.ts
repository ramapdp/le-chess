import { browserStorage, listGames, type SavedGame } from '@/features/game-review'
import { addCards, ensureDeck, loadDeck, puzzlesFrom, saveDeck } from '@/features/puzzles'
import { ensureDigests, makeDigest, saveDigest } from './digest'
import { loadUsernames } from './identity'

type KV = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Dipanggil sesudah game tersimpan: menambah digest (bila username cocok) dan kartu Leitner.
 * `ensure*` dulu supaya pengguna lama langsung terisi dari game yang masih tersimpan.
 */
export function recordGame(kv: KV, game: SavedGame, now: number = Date.now()): void {
  const games = listGames(kv)
  const names = loadUsernames(kv)
  ensureDigests(kv, games, names)
  ensureDeck(kv, games, now)
  const digest = makeDigest(game, names)
  if (digest) saveDigest(kv, digest)
  saveDeck(kv, addCards(loadDeck(kv), puzzlesFrom([game], names), now))
}

export function onGameSaved(game: SavedGame): void {
  const kv = browserStorage()
  if (kv) recordGame(kv, game)
}
