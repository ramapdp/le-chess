import { describe, expect, it, vi } from 'vitest'
import { ImportError, isValidUsername } from './importTypes'
import { fetchGames, parseGames } from './lichess'

const line = (o: object) => JSON.stringify(o)
const game = (o: object = {}) => ({
  id: 'abc12345', variant: 'standard', speed: 'blitz', createdAt: 1_700_000_000_000, status: 'mate', winner: 'white',
  players: { white: { user: { name: 'rama' }, rating: 1650 }, black: { user: { name: 'lawan' }, rating: 1700 } },
  pgn: '[White "rama"]\n\n1. e4 e5 *', ...o,
})

describe('isValidUsername', () => {
  it('menerima huruf, angka, _ dan -, 2-30 karakter', () => {
    expect(isValidUsername('rama_1-x')).toBe(true)
    expect(isValidUsername('ab')).toBe(true)
    expect(isValidUsername('a'.repeat(30))).toBe(true)
  })
  it('menolak terlalu pendek, terlalu panjang, dan karakter terlarang', () => {
    expect(isValidUsername('a')).toBe(false)
    expect(isValidUsername('a'.repeat(31))).toBe(false)
    expect(isValidUsername('a b')).toBe(false)
    expect(isValidUsername('a/../b')).toBe(false)
    expect(isValidUsername('')).toBe(false)
  })
})

describe('parseGames', () => {
  it('memetakan game normal', () => {
    expect(parseGames(line(game()))).toEqual([{
      id: 'abc12345', white: 'rama', black: 'lawan', whiteRating: 1650, blackRating: 1700,
      result: '1-0', speed: 'blitz', createdAt: 1_700_000_000_000, pgn: '[White "rama"]\n\n1. e4 e5 *',
    }])
  })
  it('mempertahankan urutan respons', () => {
    const out = parseGames([line(game({ id: 'a1' })), line(game({ id: 'b2' }))].join('\n'))
    expect(out.map((g) => g.id)).toEqual(['a1', 'b2'])
  })
  it('membuang varian non-standar', () => {
    expect(parseGames(line(game({ variant: 'chess960' })))).toEqual([])
  })
  it('melewati baris kosong, rusak, dan tanpa pgn', () => {
    const text = ['', 'bukan json', line(game({ pgn: undefined })), line(game({ id: 'ok123456' })), ''].join('\n')
    expect(parseGames(text).map((g) => g.id)).toEqual(['ok123456'])
  })
  it('hasil: menang, kalah, remis, tanpa winner', () => {
    const r = (o: object) => parseGames(line(game(o)))[0].result
    expect(r({ winner: 'white' })).toBe('1-0')
    expect(r({ winner: 'black' })).toBe('0-1')
    expect(r({ winner: undefined, status: 'draw' })).toBe('1/2-1/2')
    expect(r({ winner: undefined, status: 'stalemate' })).toBe('1/2-1/2')
    expect(r({ winner: undefined, status: 'started' })).toBe('*')
  })
  it('pemain anonim dan AI', () => {
    const g = parseGames(line(game({ players: { white: { aiLevel: 3 }, black: {} } })))[0]
    expect(g.white).toBe('Stockfish level 3')
    expect(g.black).toBe('Anonim')
    expect(g.whiteRating).toBeUndefined()
  })
})

const res = (status: number, body = '') => Promise.resolve(new Response(body, { status }))

describe('fetchGames', () => {
  it('memanggil endpoint dengan username ter-encode, max=20, dan header ndjson', async () => {
    const f = vi.fn(() => res(200, line(game())))
    const out = await fetchGames('rama_1', undefined, f as unknown as typeof fetch)
    expect(out).toHaveLength(1)
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://lichess.org/api/games/user/rama_1?max=20&pgnInJson=true')
    expect((init.headers as Record<string, string>).Accept).toBe('application/x-ndjson')
  })
  it('username tidak valid ditolak tanpa request', async () => {
    const f = vi.fn()
    await expect(fetchGames('a/b', undefined, f as unknown as typeof fetch)).rejects.toMatchObject({ code: 'invalid' })
    expect(f).not.toHaveBeenCalled()
  })
  it.each([[404, 'not-found'], [429, 'rate-limit'], [500, 'network']])('HTTP %i menjadi %s', async (status, code) => {
    const f = () => res(status)
    const err = await fetchGames('rama', undefined, f as unknown as typeof fetch).catch((e) => e)
    expect(err).toBeInstanceOf(ImportError)
    expect(err.code).toBe(code)
  })
  it('kegagalan jaringan menjadi network', async () => {
    const f = () => Promise.reject(new TypeError('Failed to fetch'))
    await expect(fetchGames('rama', undefined, f as unknown as typeof fetch)).rejects.toMatchObject({ code: 'network' })
  })
  it('AbortError diteruskan apa adanya', async () => {
    const abort = new DOMException('aborted', 'AbortError')
    const f = () => Promise.reject(abort)
    await expect(fetchGames('rama', undefined, f as unknown as typeof fetch)).rejects.toBe(abort)
  })
})
