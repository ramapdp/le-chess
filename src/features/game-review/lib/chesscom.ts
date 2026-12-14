import { ImportError, isValidUsername, type ImportedGame } from './importTypes'

const BASE = 'https://api.chess.com/pub/player/'
const MAX_GAMES = 20
const MAX_MONTHS = 3
const RESULT = /\[Result "(1-0|0-1|1\/2-1\/2|\*)"\]/

type RawSide = { username?: string; rating?: number }
type RawGame = { uuid?: string; pgn?: string; end_time?: number; time_class?: string; rules?: string; white?: RawSide; black?: RawSide }

/** Satu arsip bulanan → game standar, terbaru dulu (arsip aslinya dari terlama). */
export function parseMonth(json: unknown): ImportedGame[] {
  const games = (json as { games?: unknown } | null)?.games
  if (!Array.isArray(games)) return []
  const out: ImportedGame[] = []
  for (const g of games as RawGame[]) {
    if (!g || g.rules !== 'chess' || typeof g.uuid !== 'string' || typeof g.pgn !== 'string' || typeof g.end_time !== 'number') continue
    out.push({
      id: g.uuid, white: g.white?.username ?? 'Anonim', black: g.black?.username ?? 'Anonim',
      whiteRating: g.white?.rating, blackRating: g.black?.rating,
      result: (RESULT.exec(g.pgn)?.[1] ?? '*') as ImportedGame['result'],
      speed: g.time_class ?? '', createdAt: g.end_time * 1000, pgn: g.pgn,
    })
  }
  return out.reverse()
}

async function getJson(url: string, signal: AbortSignal | undefined, f: typeof fetch): Promise<unknown> {
  let r: Response
  try {
    r = await f(url, { signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ImportError('network')
  }
  if (r.status === 404) throw new ImportError('not-found')
  if (r.status === 429) throw new ImportError('rate-limit')
  if (!r.ok) throw new ImportError('network')
  try {
    return await r.json()
  } catch {
    throw new ImportError('network')
  }
}

/** 20 game terbaru dari paling banyak 3 bulan terakhir. `AbortError` dilempar apa adanya; kegagalan lain menjadi `ImportError`. */
export async function fetchGames(username: string, signal?: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<ImportedGame[]> {
  if (!isValidUsername(username)) throw new ImportError('invalid')
  const index = (await getJson(`${BASE}${encodeURIComponent(username.toLowerCase())}/games/archives`, signal, fetchImpl)) as { archives?: unknown } | null
  const urls = (Array.isArray(index?.archives) ? index.archives : [])
    .filter((u): u is string => typeof u === 'string' && u.startsWith(BASE))
    .slice(-MAX_MONTHS)
    .reverse()
  const out: ImportedGame[] = []
  for (const url of urls) {
    if (out.length >= MAX_GAMES) break
    try {
      out.push(...parseMonth(await getJson(url, signal, fetchImpl)))
    } catch (e) {
      // Pengguna sudah terbukti ada; 404 pada satu bulan adalah kegagalan jaringan, bukan "tidak ditemukan".
      throw e instanceof ImportError && e.code === 'not-found' ? new ImportError('network') : e
    }
  }
  return out.slice(0, MAX_GAMES)
}
