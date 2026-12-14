# Import Game dari Lichess Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pengguna mengetik username Lichess di halaman `/review`, memilih satu dari 20 game terbaru, dan kolom PGN terisi.

**Architecture:** Modul murni `lib/lichess.ts` (parser NDJSON + fetch) di `features/game-review`, komponen `LichessImport` yang memanggilnya dan melapor lewat `onPick(pgn)`, lalu satu baris di `ReviewWorkbench`. Fetch langsung dari browser ke API Lichess; satu request membawa metadata dan PGN.

**Tech Stack:** React 19, TypeScript, Vitest, chess.js (tidak dipakai di fitur ini), CSS di `src/styles/theme.css`.

Spec: `docs/superpowers/specs/2026-12-14-lichess-import-design.md`.

## Global Constraints

- Endpoint: `GET https://lichess.org/api/games/user/{username}?max=20&pgnInJson=true`, header `Accept: application/x-ndjson`. Tanpa proxy, tanpa token.
- Username valid: `/^[A-Za-z0-9_-]{2,30}$/`.
- Game dengan `variant !== 'standard'` dibuang.
- Kunci localStorage: `le-chess:lichess-user`, ditulis hanya setelah fetch berhasil, akses dibungkus `try/catch`.
- Klik game hanya mengisi kolom PGN; tombol **Analisis** tetap manual.
- Teks UI berbahasa Indonesia; pesan error memakai `role="alert"` dan kelas `error`.
- Tidak ada tes komponen (proyek tidak memakainya); tes hanya untuk `lib/`.

## File Structure

- Create `src/features/game-review/lib/lichess.ts`: tipe, `isValidUsername`, `parseGames`, `fetchGames`, `LichessError`.
- Create `src/features/game-review/lib/lichess.test.ts`: tes unit modul di atas.
- Create `src/features/game-review/components/LichessImport.tsx`: input, daftar, error, abort.
- Modify `src/features/game-review/components/ReviewWorkbench.tsx`: pasang komponen.
- Modify `src/styles/theme.css`: gaya daftar game.

---

### Task 1: Modul `lichess.ts` dengan tes

**Files:**
- Create: `src/features/game-review/lib/lichess.ts`
- Test: `src/features/game-review/lib/lichess.test.ts`

**Interfaces:**
- Produces:
  - `type ImportedGame = { id: string; white: string; black: string; whiteRating?: number; blackRating?: number; result: '1-0' | '0-1' | '1/2-1/2' | '*'; speed: string; createdAt: number; pgn: string }`
  - `type LichessErrorCode = 'invalid' | 'not-found' | 'rate-limit' | 'network'`
  - `class LichessError extends Error { code: LichessErrorCode }`
  - `isValidUsername(u: string): boolean`
  - `parseGames(ndjson: string): ImportedGame[]`
  - `fetchGames(username: string, signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<ImportedGame[]>`

- [ ] **Step 1: Tulis tes yang gagal**

Buat `src/features/game-review/lib/lichess.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { fetchGames, isValidUsername, LichessError, parseGames } from './lichess'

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
    expect(err).toBeInstanceOf(LichessError)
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
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/lichess.test.ts`
Expected: FAIL, modul `./lichess` tidak ditemukan.

- [ ] **Step 3: Tulis implementasi minimal**

Buat `src/features/game-review/lib/lichess.ts`:

```ts
export type ImportedGame = {
  id: string
  white: string
  black: string
  whiteRating?: number
  blackRating?: number
  result: '1-0' | '0-1' | '1/2-1/2' | '*'
  speed: string
  createdAt: number
  pgn: string
}

export type LichessErrorCode = 'invalid' | 'not-found' | 'rate-limit' | 'network'

export class LichessError extends Error {
  constructor(public code: LichessErrorCode) {
    super(code)
  }
}

export const isValidUsername = (u: string) => /^[A-Za-z0-9_-]{2,30}$/.test(u)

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

/** 20 game terbaru. `AbortError` dilempar apa adanya; kegagalan lain menjadi `LichessError`. */
export async function fetchGames(username: string, signal?: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<ImportedGame[]> {
  if (!isValidUsername(username)) throw new LichessError('invalid')
  let r: Response
  try {
    r = await fetchImpl(`https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=20&pgnInJson=true`, {
      headers: { Accept: 'application/x-ndjson' }, signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new LichessError('network')
  }
  if (r.status === 404) throw new LichessError('not-found')
  if (r.status === 429) throw new LichessError('rate-limit')
  if (!r.ok) throw new LichessError('network')
  return parseGames(await r.text())
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run src/features/game-review/lib/lichess.test.ts`
Expected: PASS, semua tes hijau.

- [ ] **Step 5: Commit**

```bash
git add src/features/game-review/lib/lichess.ts src/features/game-review/lib/lichess.test.ts
git commit -m "feat: add Lichess game fetch and NDJSON parser

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Komponen `LichessImport` dan pemasangan di workbench

**Files:**
- Create: `src/features/game-review/components/LichessImport.tsx`
- Modify: `src/features/game-review/components/ReviewWorkbench.tsx` (import di sekitar baris 10, sisipan sebelum `<section className="panel" aria-label="Masukkan game">`)
- Modify: `src/styles/theme.css` (tambahkan setelah aturan `.error`, sekitar baris 109)

**Interfaces:**
- Consumes (dari Task 1): `fetchGames(username, signal?)`, `LichessError` (`.code: LichessErrorCode`), `ImportedGame`; dari `../lib/history`: `browserStorage(): KV | null`; dari `@/shared/components/ui/button`: `Button` (prop `variant="outline"` sudah dipakai di workbench).
- Produces: `LichessImport({ onPick, disabled }: { onPick: (pgn: string) => void; disabled?: boolean })`.

- [ ] **Step 1: Tulis komponen**

Buat `src/features/game-review/components/LichessImport.tsx`:

```tsx
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { browserStorage } from '../lib/history'
import { fetchGames, LichessError, type ImportedGame, type LichessErrorCode } from '../lib/lichess'

const USER_KEY = 'le-chess:lichess-user'

const MESSAGES: Record<LichessErrorCode | 'empty', string> = {
  invalid: 'Username tidak valid (2–30 karakter: huruf, angka, _, -).',
  'not-found': 'Pengguna tidak ditemukan.',
  'rate-limit': 'Terlalu banyak permintaan ke Lichess, coba lagi sebentar lagi.',
  network: 'Gagal terhubung ke Lichess.',
  empty: 'Tidak ada game standar untuk pengguna ini.',
}

const who = (name: string, rating?: number) => (rating ? `${name} (${rating})` : name)

export function LichessImport({ onPick, disabled }: { onPick: (pgn: string) => void; disabled?: boolean }) {
  const [user, setUser] = useState('')
  const [games, setGames] = useState<ImportedGame[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<keyof typeof MESSAGES | null>(null)
  const abort = useRef<AbortController | null>(null)

  // Dibaca setelah mount agar HTML awal sama di semua klien.
  useEffect(() => {
    try { setUser(browserStorage()?.getItem(USER_KEY) ?? '') } catch { /* penyimpanan tidak tersedia */ }
    return () => abort.current?.abort()
  }, [])

  async function load() {
    abort.current?.abort()
    const ctl = (abort.current = new AbortController())
    const name = user.trim()
    setLoading(true)
    setError(null)
    try {
      const list = await fetchGames(name, ctl.signal)
      setGames(list)
      if (!list.length) setError('empty')
      try { browserStorage()?.setItem(USER_KEY, name) } catch { /* kuota atau mode privat */ }
    } catch (e) {
      if (ctl.signal.aborted) return
      setGames(null)
      setError(e instanceof LichessError ? e.code : 'network')
    } finally {
      if (!ctl.signal.aborted) setLoading(false)
    }
  }

  return (
    <section className="panel" aria-label="Import dari Lichess">
      <form className="row" onSubmit={(e) => { e.preventDefault(); load() }}>
        <label htmlFor="lichess-user">Import dari Lichess</label>
        <input id="lichess-user" value={user} maxLength={30} autoComplete="off" placeholder="username" onChange={(e) => setUser(e.target.value)} disabled={loading || disabled} />
        <Button type="submit" variant="outline" disabled={loading || disabled || !user.trim()}>{loading ? 'Memuat…' : 'Ambil'}</Button>
      </form>
      {error && <p role="alert" className="error">{MESSAGES[error]}</p>}
      {games && games.length > 0 && (
        <ul className="lichess-list">
          {games.map((g) => (
            <li key={g.id}>
              <button type="button" disabled={disabled} onClick={() => onPick(g.pgn)}>
                <span>{who(g.white, g.whiteRating)} vs {who(g.black, g.blackRating)}</span>
                <span className="mono">{g.result} · {g.speed} · {new Date(g.createdAt).toLocaleDateString('id-ID')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
```

- [ ] **Step 2: Pasang di `ReviewWorkbench`**

Di `src/features/game-review/components/ReviewWorkbench.tsx`, tambahkan impor setelah `import { LabelBadge } from './LabelBadge'`:

```tsx
import { LichessImport } from './LichessImport'
```

Lalu sisipkan tepat sebelum `<section className="panel" aria-label="Masukkan game">`:

```tsx
      <LichessImport onPick={setPgn} disabled={running} />

```

- [ ] **Step 3: Tambahkan gaya**

Di `src/styles/theme.css`, setelah blok `.error { ... }` (mulai baris 109), tambahkan:

```css
.lichess-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; max-height: 18rem; overflow-y: auto; }
.lichess-list button {
  width: 100%; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.25rem 1rem;
  padding: 0.55rem 0.75rem; text-align: left; font: inherit; color: inherit; background: transparent;
  border: 1px solid currentColor; border-radius: 0.5rem; cursor: pointer; opacity: 0.85;
}
.lichess-list button:hover:not(:disabled), .lichess-list button:focus-visible { opacity: 1; }
.lichess-list button:disabled { cursor: not-allowed; opacity: 0.5; }
```

- [ ] **Step 4: Typecheck dan seluruh tes**

Run: `npm run typecheck && npm test`
Expected: tanpa error tipe; semua tes lulus.

- [ ] **Step 5: Verifikasi manual di browser**

Run: `npm run dev`, buka `http://localhost:3000/review`. Periksa:
1. Username kosong → tombol **Ambil** nonaktif.
2. `a/b` → pesan "Username tidak valid…" (tanpa request di tab Network).
3. `thisuserdoesnotexist12345` → "Pengguna tidak ditemukan."
4. Username nyata (mis. `DrNykterstein`) → 20 baris; klik satu → textarea terisi; **Analisis** berjalan normal.
5. Muat ulang halaman → input berisi username tadi.
6. Saat analisis berjalan, input, tombol, dan baris daftar nonaktif.
7. Papan keyboard: Tab ke baris daftar, Enter memilih.

Expected: semuanya sesuai. Bila ada yang berbeda, perbaiki sebelum commit.

- [ ] **Step 6: Commit**

```bash
git add src/features/game-review/components/LichessImport.tsx src/features/game-review/components/ReviewWorkbench.tsx src/styles/theme.css
git commit -m "feat: import recent games from Lichess in Review

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

## Self-Review

- **Cakupan spec:** panel di atas textarea (Task 2 step 2); username diingat, ditulis setelah sukses (Task 2 step 1); varian non-standar dibuang, pemain anonim/AI, hasil, urutan (Task 1); error 404/429/jaringan/invalid/kosong (Task 1 dan MESSAGES); abort saat pencarian baru dan unmount (Task 2); `disabled` saat analisis (Task 2); aksesibilitas: label, `<ul>` dengan `<button>` (Task 2); tanpa tes komponen, verifikasi manual (step 5).
- **Placeholder:** tidak ada.
- **Konsistensi tipe:** `ImportedGame`, `LichessError.code`, `LichessErrorCode`, `fetchGames(username, signal?, fetchImpl?)` identik di Task 1 dan 2. `MESSAGES` mencakup keempat kode ditambah `'empty'`.
