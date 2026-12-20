import { listGames, MAX_GAMES, saveGame, STORAGE_KEY, type SavedGame } from '@/features/game-review'
import {
  isCard, loadDeck, loadStats, mergeCards, saveDeck, saveStats, START_STATS, type Card, type Stats,
} from '@/features/puzzles'
import { isDigest, loadDigests, writeDigests, type Digest } from './digest'
import { tr } from '@/shared/i18n'

type KV = Pick<Storage, 'getItem' | 'setItem'>

export type Backup = {
  app: 'le-chess'
  version: 1
  digests: Digest[]
  deck: Card[]
  games: SavedGame[]
  stats: { game: Stats; lichess: Stats }
}

export type ImportResult =
  | { ok: true; digests: number; cards: number; games: number }
  | { ok: false; error: string }

export const exportBackup = (kv: KV): Backup => ({
  app: 'le-chess',
  version: 1,
  digests: loadDigests(kv),
  deck: loadDeck(kv),
  games: listGames(kv),
  stats: { game: loadStats(kv, 'game'), lichess: loadStats(kv, 'lichess') },
})

/** Memvalidasi game lewat pembaca riwayat yang sudah ada, tanpa menyentuh penyimpanan asli. */
function validGames(raw: unknown): SavedGame[] {
  const m = new Map<string, string>()
  m.set(STORAGE_KEY, JSON.stringify({ version: 1, games: Array.isArray(raw) ? raw : [] }))
  return listGames({ getItem: (k) => m.get(k) ?? null, setItem: () => undefined })
}

/** Menggabungkan, bukan menimpa: kunci yang sama dipertahankan dari data lokal, kecuali data lokal belum berkategori. */
export function importBackup(kv: KV, text: string): ImportResult {
  let b: Partial<Backup> | null
  try {
    b = JSON.parse(text)
  } catch {
    return { ok: false, error: tr('Berkas bukan JSON yang valid.') }
  }
  if (!b || b.app !== 'le-chess' || b.version !== 1) return { ok: false, error: tr('Berkas bukan cadangan le-chess versi ini.') }

  const digests = Array.isArray(b.digests) ? b.digests.filter(isDigest) : []
  const cards = Array.isArray(b.deck) ? b.deck.filter(isCard) : []
  const games = validGames(b.games)

  const byKey = new Map(loadDigests(kv).map((d) => [d.key, d]))
  for (const d of digests) {
    const cur = byKey.get(d.key)
    if (!cur || (!cur.cats && d.cats)) byKey.set(d.key, d)
  }
  writeDigests(kv, [...byKey.values()].sort((x, y) => y.playedAt - x.playedAt))

  saveDeck(kv, mergeCards(loadDeck(kv), cards))

  // Tertua dulu agar yang terbaru berakhir di depan; game lama tidak menggeser game lokal yang lebih baru.
  for (const g of [...games].sort((x, y) => x.savedAt - y.savedAt)) {
    const local = listGames(kv)
    if (local.length >= MAX_GAMES && g.savedAt < Math.min(...local.map((x) => x.savedAt))) continue
    saveGame(kv, g)
  }

  for (const src of ['game', 'lichess'] as const) {
    const inc = b.stats?.[src]
    if (!inc || typeof inc.solved !== 'number' || typeof inc.failed !== 'number') continue
    const cur = loadStats(kv, src)
    if (inc.solved + inc.failed > cur.solved + cur.failed) saveStats(kv, src, { ...START_STATS, ...inc })
  }

  return { ok: true, digests: digests.length, cards: cards.length, games: games.length }
}
