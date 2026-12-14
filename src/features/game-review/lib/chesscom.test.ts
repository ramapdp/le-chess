import { describe, expect, it, vi } from 'vitest'
import { fetchGames, parseMonth } from './chesscom'
import { ImportError } from './importTypes'

const P = 'https://api.chess.com/pub/player/'
const game = (o: object = {}) => ({
  uuid: 'u1', rules: 'chess', time_class: 'blitz', end_time: 1_700_000_000,
  white: { username: 'Rama', rating: 1600, result: 'win' }, black: { username: 'Lawan', rating: 1650, result: 'resigned' },
  pgn: '[Event "Live Chess"]\n[Result "1-0"]\n\n1. e4 e5 1-0', ...o,
})
const month = (...games: object[]) => ({ games })

describe('parseMonth', () => {
  it('memetakan game normal', () => {
    expect(parseMonth(month(game()))).toEqual([{
      id: 'u1', white: 'Rama', black: 'Lawan', whiteRating: 1600, blackRating: 1650,
      result: '1-0', speed: 'blitz', createdAt: 1_700_000_000_000, pgn: '[Event "Live Chess"]\n[Result "1-0"]\n\n1. e4 e5 1-0',
    }])
  })
  it('membalik urutan (arsip dari terlama)', () => {
    expect(parseMonth(month(game({ uuid: 'a' }), game({ uuid: 'b' }))).map((g) => g.id)).toEqual(['b', 'a'])
  })
  it('membuang varian non-chess', () => {
    expect(parseMonth(month(game({ rules: 'chess960' })))).toEqual([])
  })
  it('hasil dari header PGN, cadangan *', () => {
    const r = (pgn: string) => parseMonth(month(game({ pgn })))[0].result
    expect(r('[Result "0-1"]\n\n1. e4 0-1')).toBe('0-1')
    expect(r('[Result "1/2-1/2"]\n\n1. e4 1/2-1/2')).toBe('1/2-1/2')
    expect(r('1. e4 e5')).toBe('*')
  })
  it('melewati entri tanpa uuid, pgn, atau end_time', () => {
    const out = parseMonth(month(game({ uuid: undefined }), game({ pgn: undefined }), game({ end_time: undefined }), game({ uuid: 'ok' })))
    expect(out.map((g) => g.id)).toEqual(['ok'])
  })
  it('input bukan objek atau tanpa games → []', () => {
    expect(parseMonth(null)).toEqual([])
    expect(parseMonth('x')).toEqual([])
    expect(parseMonth({})).toEqual([])
  })
})

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }))
const many = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => game({ uuid: `${prefix}${i}` }))

/** fetch palsu berdasarkan peta URL → respons; URL tak dikenal gagal supaya tes tahu ada request liar. */
function fake(routes: Record<string, () => Promise<Response>>) {
  return vi.fn((url: string) => (routes[url] ? routes[url]() : Promise.reject(new Error(`tak terduga: ${url}`))))
}
const as = (f: unknown) => f as typeof fetch

describe('fetchGames', () => {
  it('username dikirim huruf kecil dan ter-encode', async () => {
    const f = fake({ [`${P}rama_1/games/archives`]: () => json({ archives: [] }) })
    expect(await fetchGames('Rama_1', undefined, as(f))).toEqual([])
    expect(f).toHaveBeenCalledWith(`${P}rama_1/games/archives`, { signal: undefined })
  })
  it('mengambil bulan terbaru dulu dan berhenti saat 20 game terkumpul', async () => {
    const f = fake({
      [`${P}uu/games/archives`]: () => json({ archives: [`${P}uu/games/2026/10`, `${P}uu/games/2026/11`, `${P}uu/games/2026/12`] }),
      [`${P}uu/games/2026/12`]: () => json(month(...many(25, 'd'))),
    })
    const out = await fetchGames('uu', undefined, as(f))
    expect(out).toHaveLength(20)
    expect(out[0].id).toBe('d24')
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('mundur ke bulan sebelumnya bila kurang, maksimal 3 bulan', async () => {
    const f = fake({
      [`${P}uu/games/archives`]: () => json({ archives: [1, 2, 3, 4].map((m) => `${P}uu/games/2026/0${m}`) }),
      [`${P}uu/games/2026/04`]: () => json(month(...many(5, 'd'))),
      [`${P}uu/games/2026/03`]: () => json(month(...many(5, 'c'))),
      [`${P}uu/games/2026/02`]: () => json(month(...many(5, 'b'))),
    })
    const out = await fetchGames('uu', undefined, as(f))
    expect(out).toHaveLength(15)
    expect(out.map((g) => g.id[0]).join('')).toBe('ddddd' + 'ccccc' + 'bbbbb')
    expect(f).toHaveBeenCalledTimes(4) // arsip + 3 bulan; bulan 01 tidak disentuh
  })
  it('mengabaikan URL arsip di luar api.chess.com/pub/player/', async () => {
    const f = fake({
      [`${P}uu/games/archives`]: () => json({ archives: ['https://evil.example/x', `${P}uu/games/2026/12`] }),
      [`${P}uu/games/2026/12`]: () => json(month(game())),
    })
    expect(await fetchGames('uu', undefined, as(f))).toHaveLength(1)
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('username tidak valid ditolak tanpa request', async () => {
    const f = vi.fn()
    await expect(fetchGames('a/b', undefined, as(f))).rejects.toMatchObject({ code: 'invalid' })
    expect(f).not.toHaveBeenCalled()
  })
  it.each([[404, 'not-found'], [429, 'rate-limit'], [500, 'network']])('arsip HTTP %i menjadi %s', async (status, code) => {
    const f = fake({ [`${P}uu/games/archives`]: () => json({}, status) })
    const err = await fetchGames('uu', undefined, as(f)).catch((e) => e)
    expect(err).toBeInstanceOf(ImportError)
    expect(err.code).toBe(code)
  })
  it('JSON arsip rusak menjadi network', async () => {
    const f = fake({ [`${P}uu/games/archives`]: () => Promise.resolve(new Response('<html>', { status: 200 })) })
    await expect(fetchGames('uu', undefined, as(f))).rejects.toMatchObject({ code: 'network' })
  })
  it('404 pada arsip bulanan menjadi network; kegagalan menggagalkan semuanya', async () => {
    const f = fake({
      [`${P}uu/games/archives`]: () => json({ archives: [`${P}uu/games/2026/11`, `${P}uu/games/2026/12`] }),
      [`${P}uu/games/2026/12`]: () => json(month(game())),
      [`${P}uu/games/2026/11`]: () => json({}, 404),
    })
    await expect(fetchGames('uu', undefined, as(f))).rejects.toMatchObject({ code: 'network' })
  })
  it('kegagalan jaringan menjadi network dan AbortError diteruskan', async () => {
    await expect(fetchGames('uu', undefined, as(() => Promise.reject(new TypeError('x'))))).rejects.toMatchObject({ code: 'network' })
    const abort = new DOMException('aborted', 'AbortError')
    await expect(fetchGames('uu', undefined, as(() => Promise.reject(abort)))).rejects.toBe(abort)
  })
})
