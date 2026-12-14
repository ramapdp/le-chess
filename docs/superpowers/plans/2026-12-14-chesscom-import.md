# Import Chess.com dan Pemilih Sumber Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Panel import di `/review` bisa memuat 20 game terbaru dari Lichess atau Chess.com, dipilih lewat toggle.

**Architecture:** Tipe dan error bersama dipindah ke `lib/importTypes.ts`. Modul baru `lib/chesscom.ts` meniru `lib/lichess.ts` (fungsi `fetchGames` dengan tanda tangan sama). `LichessImport.tsx` diganti `GameImport.tsx` yang memegang state sumber dan memilih `fetchGames` yang sesuai.

**Tech Stack:** React 19, TypeScript, Vitest, CSS tema yang ada (tanpa CSS baru).

Spec: `docs/superpowers/specs/2026-12-14-chesscom-import-design.md`. Plan ini dibangun di atas `docs/superpowers/plans/2026-12-14-lichess-import.md` (sudah dikerjakan, belum di-commit).

## Global Constraints

- Chess.com: `GET https://api.chess.com/pub/player/{username-huruf-kecil}/games/archives`, lalu tiap URL arsip bulanan. Tanpa proxy dan tanpa token (CORS terbukti aman).
- Maksimal 3 bulan terakhir, berhenti saat 20 game terkumpul, hasil dipotong 20, terbaru dulu.
- Hanya URL arsip yang diawali `https://api.chess.com/pub/player/` yang diikuti.
- Game dengan `rules !== 'chess'` dibuang. Hasil dibaca dari header PGN `[Result "…"]`, cadangan `*`.
- Kunci localStorage: `le-chess:import-source`, `le-chess:lichess-user` (sudah ada), `le-chess:chesscom-user`; username ditulis hanya setelah fetch berhasil; semua akses di `try/catch`.
- Tidak ada commit kecuali diminta pengguna. Tidak ada tes komponen; tes hanya untuk `lib/`.
- Teks UI berbahasa Indonesia; error memakai `role="alert"` dan kelas `error`.

## File Structure

- Create `src/features/game-review/lib/importTypes.ts`: `ImportedGame`, `ImportErrorCode`, `ImportError`, `isValidUsername`.
- Modify `src/features/game-review/lib/lichess.ts` dan `lichess.test.ts`: pakai `importTypes`.
- Create `src/features/game-review/lib/chesscom.ts` dan `chesscom.test.ts`.
- Create `src/features/game-review/components/GameImport.tsx`; delete `LichessImport.tsx`.
- Modify `src/features/game-review/components/ReviewWorkbench.tsx`: ganti impor dan penggunaan.

---

### Task 1: Pindahkan tipe dan error bersama ke `importTypes.ts`

**Files:**
- Create: `src/features/game-review/lib/importTypes.ts`
- Modify: `src/features/game-review/lib/lichess.ts` (bagian atas, sampai `isValidUsername`)
- Modify: `src/features/game-review/lib/lichess.test.ts` (baris impor dan satu pemakaian `LichessError`)
- Modify: `src/features/game-review/components/LichessImport.tsx` (impor dan dua pemakaian; file ini dihapus di Task 3, tapi typecheck harus hijau di sini)

**Interfaces:**
- Produces: `type ImportedGame`, `type ImportErrorCode = 'invalid' | 'not-found' | 'rate-limit' | 'network'`, `class ImportError extends Error { code: ImportErrorCode }`, `isValidUsername(u: string): boolean`. `lichess.ts` tetap mengekspor `parseGames` dan `fetchGames` (tanpa `LichessError`).

- [ ] **Step 1: Buat `importTypes.ts`**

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

export type ImportErrorCode = 'invalid' | 'not-found' | 'rate-limit' | 'network'

export class ImportError extends Error {
  constructor(public code: ImportErrorCode) {
    super(code)
  }
}

export const isValidUsername = (u: string) => /^[A-Za-z0-9_-]{2,30}$/.test(u)
```

- [ ] **Step 2: Ubah `lichess.ts`**

Ganti blok dari baris pertama file sampai dan termasuk `export const isValidUsername = ...` (tipe `ImportedGame`, `LichessErrorCode`, `class LichessError`, `isValidUsername`) dengan satu baris:

```ts
import { ImportError, isValidUsername, type ImportedGame } from './importTypes'
```

Lalu di sisa file ganti setiap `LichessError` dengan `ImportError` (ada lima kemunculan di `fetchGames`: `invalid`, `network` di catch, `not-found`, `rate-limit`, `network`).

- [ ] **Step 3: Ubah `lichess.test.ts`**

Ganti baris impor:

```ts
import { describe, expect, it, vi } from 'vitest'
import { ImportError, isValidUsername } from './importTypes'
import { fetchGames, parseGames } from './lichess'
```

Dan di tes `HTTP %i menjadi %s` ganti `toBeInstanceOf(LichessError)` dengan `toBeInstanceOf(ImportError)`.

- [ ] **Step 4: Ubah `LichessImport.tsx` sementara**

Ganti baris impor `lichess` menjadi:

```tsx
import { ImportError, type ImportErrorCode, type ImportedGame } from '../lib/importTypes'
import { fetchGames } from '../lib/lichess'
```

Dan ganti `LichessErrorCode` menjadi `ImportErrorCode` (di `MESSAGES`) serta `LichessError` menjadi `ImportError` (di `catch`).

- [ ] **Step 5: Verifikasi**

Run: `npm run typecheck && npx vitest run src/features/game-review/lib/lichess.test.ts`
Expected: tanpa error tipe; tes Lichess tetap lulus (perilaku tidak berubah).

---

### Task 2: Modul `chesscom.ts` dengan tes

**Files:**
- Create: `src/features/game-review/lib/chesscom.ts`
- Test: `src/features/game-review/lib/chesscom.test.ts`

**Interfaces:**
- Consumes (Task 1): `ImportedGame`, `ImportError`, `isValidUsername` dari `./importTypes`.
- Produces: `parseMonth(json: unknown): ImportedGame[]` (terbaru dulu), `fetchGames(username: string, signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<ImportedGame[]>`.

- [ ] **Step 1: Tulis tes yang gagal**

Buat `src/features/game-review/lib/chesscom.test.ts`:

```ts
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
      [`${P}u/games/archives`]: () => json({ archives: [`${P}u/games/2026/10`, `${P}u/games/2026/11`, `${P}u/games/2026/12`] }),
      [`${P}u/games/2026/12`]: () => json(month(...many(25, 'd'))),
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
    expect(out.map((g) => g.id[0])).toEqual([...'ddddd', ...'ccccc', ...'bbbbb'].map((c) => c))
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
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/features/game-review/lib/chesscom.test.ts`
Expected: FAIL, modul `./chesscom` tidak ditemukan.

- [ ] **Step 3: Tulis implementasi**

Buat `src/features/game-review/lib/chesscom.ts`:

```ts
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
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run src/features/game-review/lib/chesscom.test.ts`
Expected: PASS, semua tes hijau. Bila `f` toHaveBeenCalledWith pada tes pertama gagal karena argumen kedua, periksa bahwa `getJson` memanggil `f(url, { signal })` persis.

---

### Task 3: `GameImport` dengan toggle dan pemasangan

**Files:**
- Create: `src/features/game-review/components/GameImport.tsx`
- Delete: `src/features/game-review/components/LichessImport.tsx`
- Modify: `src/features/game-review/components/ReviewWorkbench.tsx` (impor dan penggunaan `LichessImport`)

**Interfaces:**
- Consumes: `fetchGames` dari `../lib/lichess` dan `../lib/chesscom` (tanda tangan sama: `(username, signal?) => Promise<ImportedGame[]>`), `ImportError`, `ImportErrorCode`, `ImportedGame` dari `../lib/importTypes`, `browserStorage` dari `../lib/history`, `Button` dari `@/shared/components/ui/button`.
- Produces: `GameImport({ onPick, disabled }: { onPick: (pgn: string) => void; disabled?: boolean })`.

- [ ] **Step 1: Buat `GameImport.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { browserStorage } from '../lib/history'
import { fetchGames as fetchChesscom } from '../lib/chesscom'
import { ImportError, type ImportedGame, type ImportErrorCode } from '../lib/importTypes'
import { fetchGames as fetchLichess } from '../lib/lichess'

type Source = 'lichess' | 'chesscom'

const SOURCE_KEY = 'le-chess:import-source'
const SOURCES: Record<Source, { label: string; userKey: string; fetch: typeof fetchLichess }> = {
  lichess: { label: 'Lichess', userKey: 'le-chess:lichess-user', fetch: fetchLichess },
  chesscom: { label: 'Chess.com', userKey: 'le-chess:chesscom-user', fetch: fetchChesscom },
}

const message = (code: ImportErrorCode | 'empty', label: string) => ({
  invalid: 'Username tidak valid (2–30 karakter: huruf, angka, _, -).',
  'not-found': `Pengguna tidak ditemukan di ${label}.`,
  'rate-limit': `Terlalu banyak permintaan ke ${label}, coba lagi sebentar lagi.`,
  network: `Gagal terhubung ke ${label}.`,
  empty: 'Tidak ada game standar untuk pengguna ini.',
})[code]

const read = (key: string) => { try { return browserStorage()?.getItem(key) ?? '' } catch { return '' } }
const write = (key: string, value: string) => { try { browserStorage()?.setItem(key, value) } catch { /* kuota atau mode privat */ } }

const who = (name: string, rating?: number) => (rating ? `${name} (${rating})` : name)

export function GameImport({ onPick, disabled }: { onPick: (pgn: string) => void; disabled?: boolean }) {
  const [source, setSource] = useState<Source>('lichess')
  const [user, setUser] = useState('')
  const [games, setGames] = useState<ImportedGame[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<ImportErrorCode | 'empty' | null>(null)
  const abort = useRef<AbortController | null>(null)

  // Dibaca setelah mount agar HTML awal sama di semua klien.
  useEffect(() => { if (read(SOURCE_KEY) === 'chesscom') setSource('chesscom') }, [])
  useEffect(() => setUser(read(SOURCES[source].userKey)), [source])
  useEffect(() => () => abort.current?.abort(), [])

  function choose(next: Source) {
    if (next === source) return
    abort.current?.abort()
    setLoading(false)
    setGames(null)
    setError(null)
    setSource(next)
    write(SOURCE_KEY, next)
  }

  async function load() {
    abort.current?.abort()
    const ctl = (abort.current = new AbortController())
    const src = SOURCES[source]
    const name = user.trim()
    setLoading(true)
    setError(null)
    try {
      const list = await src.fetch(name, ctl.signal)
      setGames(list)
      if (!list.length) setError('empty')
      write(src.userKey, name)
    } catch (e) {
      if (ctl.signal.aborted) return
      setGames(null)
      setError(e instanceof ImportError ? e.code : 'network')
    } finally {
      if (!ctl.signal.aborted) setLoading(false)
    }
  }

  return (
    <section className="panel" aria-label="Import game">
      <div className="row" role="group" aria-label="Sumber game">
        {(Object.keys(SOURCES) as Source[]).map((k) => (
          <Button key={k} type="button" size="sm" variant={k === source ? 'default' : 'outline'} aria-pressed={k === source} disabled={disabled} onClick={() => choose(k)}>
            {SOURCES[k].label}
          </Button>
        ))}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); load() }}>
        <label htmlFor="import-user">Username</label>
        <input id="import-user" value={user} maxLength={30} autoComplete="off" placeholder="username" onChange={(e) => setUser(e.target.value)} disabled={loading || disabled} />
        <Button type="submit" variant="outline" disabled={loading || disabled || !user.trim()}>{loading ? 'Memuat…' : 'Ambil'}</Button>
      </form>
      {error && <p role="alert" className="error">{message(error, SOURCES[source].label)}</p>}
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

Kelas CSS `lichess-list` dipertahankan apa adanya (nama historis; tidak diganti agar diff kecil).

- [ ] **Step 2: Hapus komponen lama dan ganti pemakaian**

```bash
rm src/features/game-review/components/LichessImport.tsx
```

Di `ReviewWorkbench.tsx` ganti `import { LichessImport } from './LichessImport'` dengan `import { GameImport } from './GameImport'`, dan `<LichessImport onPick={setPgn} disabled={running} />` dengan `<GameImport onPick={setPgn} disabled={running} />`.

- [ ] **Step 3: Typecheck dan seluruh tes**

Run: `npm run typecheck && npm test`
Expected: tanpa error tipe; semua tes lulus.

- [ ] **Step 4: Verifikasi manual di browser**

Run: `npm run dev`, buka `http://localhost:3000/review`. Periksa:
1. Toggle tampil; Lichess aktif secara bawaan; klik Chess.com mengganti tombol aktif.
2. Chess.com + username aktif (mis. `hikaru`) → 20 baris dengan rating; klik satu mengisi textarea; **Analisis** berjalan.
3. Chess.com + username ngawur (`thisuserdoesnotexist12345`) → "Pengguna tidak ditemukan di Chess.com."
4. Muat ulang → sumber terakhir dan username sumber itu terisi; ganti ke Lichess → username Lichess tersimpan muncul.
5. Klik **Ambil** lalu langsung ganti sumber → tidak ada daftar atau error sisa dari sumber sebelumnya.
6. Saat analisis berjalan, toggle, input, tombol, dan baris daftar nonaktif.
7. Fokus keyboard: Tab melewati toggle, input, Ambil, lalu baris daftar.

Expected: semuanya sesuai; bila ada yang berbeda, perbaiki sebelum selesai.

---

## Self-Review

- **Cakupan spec:** `importTypes` dan rename error (Task 1); `chesscom.ts` termasuk huruf kecil, 3 bulan, 20 game, filter URL, `rules`, hasil dari header, semua pemetaan error, bulan 404 → `network` (Task 2); toggle `aria-pressed`, tiga kunci localStorage, ganti sumber membatalkan dan mengosongkan, pesan menyebut sumber, label "Username", `aria-label` "Import game" (Task 3); pemasangan di workbench (Task 3 step 2); tes sesuai spec bagian 7.
- **Placeholder:** tidak ada.
- **Konsistensi tipe:** `ImportedGame`, `ImportError.code`, `ImportErrorCode`, dan `fetchGames(username, signal?, fetchImpl?)` identik di Task 1, 2, dan 3. `SOURCES[k].fetch` bertipe `typeof fetchLichess`, kompatibel dengan `fetchChesscom` (tanda tangan sama).
