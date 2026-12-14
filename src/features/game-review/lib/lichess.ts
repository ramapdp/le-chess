import { ImportError, isValidUsername, type ImportedGame } from './importTypes'

type RawPlayer = { user?: { name?: string }; rating?: number; aiLevel?: number }
type Raw = {
  id?: string; variant?: string; speed?: string; createdAt?: number; status?: string
  winner?: 'white' | 'black'; pgn?: string; players?: { white?: RawPlayer; black?: RawPlayer }
}

const nameOf = (p?: RawPlayer) => p?.user?.name ?? (p?.aiLevel ? `Stockfish level ${p.aiLevel}` : 'Anonim')

function resultOf(g: Raw): ImportedGame['result'] {
  if (g.winner === 'white') return '1-0'
  if (g.winner === 'black') return '0-1'
  return g.status === 'draw' || g.status === 'stalemate' ? '1/2-1/2' : '*'
}

/** NDJSON dari Lichess → game standar. Baris kosong, rusak, atau tanpa id/pgn/createdAt dilewati. */
export function parseGames(ndjson: string): ImportedGame[] {
  const out: ImportedGame[] = []
  for (const text of ndjson.split('\n')) {
    if (!text.trim()) continue
    let g: Raw
    try { g = JSON.parse(text) } catch { continue }
    if (g.variant !== 'standard' || typeof g.id !== 'string' || typeof g.pgn !== 'string' || typeof g.createdAt !== 'number') continue
    out.push({
      id: g.id, white: nameOf(g.players?.white), black: nameOf(g.players?.black),
      whiteRating: g.players?.white?.rating, blackRating: g.players?.black?.rating,
      result: resultOf(g), speed: g.speed ?? '', createdAt: g.createdAt, pgn: g.pgn,
    })
  }
  return out
}

/** 20 game terbaru. `AbortError` dilempar apa adanya; kegagalan lain menjadi `ImportError`. */
export async function fetchGames(username: string, signal?: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<ImportedGame[]> {
  if (!isValidUsername(username)) throw new ImportError('invalid')
  let r: Response
  try {
    r = await fetchImpl(`https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=20&pgnInJson=true`, {
      headers: { Accept: 'application/x-ndjson' }, signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ImportError('network')
  }
  if (r.status === 404) throw new ImportError('not-found')
  if (r.status === 429) throw new ImportError('rate-limit')
  if (!r.ok) throw new ImportError('network')
  return parseGames(await r.text())
}
