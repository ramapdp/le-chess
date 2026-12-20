import { Link } from '@tanstack/react-router'
import { Chess } from 'chess.js'
import { Dumbbell, Puzzle } from 'lucide-react'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { chips, wrap } from '@/shared/lib/ui'
import { RecentGames } from './RecentGames'

// Opera Game, posisi setelah 16. Qb8+: contoh nyata dari yang ditandai review.
const OPERA = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+'
const SHOWCASE = (() => {
  const c = new Chess()
  c.loadPgn(OPERA)
  const last = c.history({ verbose: true }).at(-1)!
  return { fen: c.fen(), lastMove: last.from + last.to }
})()

// Contoh jalur, hanya ilustrasi: bukan progres latihanmu.
const SAMPLE_LINE = ['e4', 'c5', 'Nf3', 'd6']

const PUZZLE_MODES = ['Berating', 'Rush', 'Kesalahanku']

const tile = (bg: string) =>
  `grid content-start gap-3 rounded-[18px] border-4 border-ink p-5 text-ink shadow-[0_7px_0_var(--color-ink)] ${bg}`
const tileTitle = 'flex items-center gap-2 text-2xl font-black tracking-[-.03em]'
const tileText = 'max-w-[38rem] leading-[1.4] font-medium'
const tileActions = 'mt-auto flex flex-wrap items-center gap-4'
const chip = 'rounded-xs border-3 border-ink px-2.5 py-[.2rem] font-mono text-[.95rem] font-extrabold shadow-lip-sm'

export function Home() {
  return (
    <main className="min-h-[calc(100vh-72px)] pb-12 text-white">
      <section className={`${wrap} grid items-center gap-7 pt-2 desk:grid-cols-[1fr_minmax(0,400px)] desk:gap-12 desk:pt-6`} aria-labelledby="hero-title">
        <div>
          <h1
            id="hero-title"
            className="max-w-[13ch] text-[length:clamp(2.5rem,7vw,4.75rem)] leading-[.95] font-black tracking-[-.05em] text-gold text-balance [text-shadow:0_4px_0_var(--color-ink)]"
          >
            Salah itu bagian dari belajar.
          </h1>
          <p className="mt-5 max-w-lg text-[1.1rem] leading-normal font-medium">Tempel PGN dan Stockfish menandai tiap langkahmu. Latih bukaan dan pecahkan puzzle sampai tak ada lagi langkah yang salah.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild size="lg" className="bg-gold text-ink"><Link to="/review">Tempel PGN</Link></Button>
            <Link to="/coaching/opening" className="py-3 font-bold text-white hover:text-gold">Atau latih bukaan</Link>
          </div>
        </div>
        <figure className="grid gap-3 rounded-3xl border-4 border-ink bg-paper p-4 text-ink shadow-[0_8px_0_var(--color-ink)]">
          <Board fen={SHOWCASE.fen} lastMove={SHOWCASE.lastMove} bestMove="b3b8" />
          <figcaption className="flex items-center gap-4 pt-1 pb-1 text-[.9rem] leading-[1.4] font-semibold">
            <span
              className="relative grid aspect-[5/4] w-16 shrink-0 animate-stamp place-items-center rounded-[18px] border-4 border-ink bg-teal font-mono text-[1.7rem] font-black tracking-tight text-ink shadow-[0_6px_0_var(--color-ink)] [transform:rotate(-5deg)] before:absolute before:inset-0 before:grid before:animate-stamp-out before:place-items-center before:rounded-[14px] before:bg-accent-2 before:content-['??'] after:content-['!!']"
              aria-hidden="true"
            />
            <span><strong>16. Qb8+</strong> ratu dikorbankan, mat dua langkah kemudian. Review menandai langkah seperti ini di gamemu.</span>
          </figcaption>
        </figure>
      </section>

      <div className={`${wrap} mt-10 grid gap-8`}>
        <RecentGames />
        <div className="grid gap-5 min-[760px]:grid-cols-2 min-[760px]:gap-6">
          <section className={tile('bg-white')} aria-labelledby="train-title">
            <h2 id="train-title" className={tileTitle}><Dumbbell size={22} strokeWidth={2.5} aria-hidden="true" /> Latih bukaan</h2>
            <p className={tileText}>Mainkan jalur bukaan langkah demi langkah. Coach memberi petunjuk dan koreksi, lalu Stockfish menilai.</p>
            <ul className={chips} aria-label="Contoh jalur bukaan">
              {SAMPLE_LINE.map((m) => <li key={m} className={`${chip} bg-green-400`}>{m}</li>)}
              <li className={`${chip} border-dashed bg-white opacity-60 shadow-none`} aria-hidden="true">…</li>
            </ul>
            <div className={tileActions}>
              <Button asChild size="lg" className="bg-ink text-white"><Link to="/coaching/opening">Pilih bukaan</Link></Button>
            </div>
          </section>
          <section className={tile('bg-teal')} aria-labelledby="puzzle-title">
            <h2 id="puzzle-title" className={tileTitle}><Puzzle size={22} strokeWidth={2.5} aria-hidden="true" /> Puzzle</h2>
            <p className={tileText}>Cari langkah terbaik dari posisi nyata. Pilih puzzle berating, adu cepat di Rush, atau ulangi kesalahan dari gamemu sendiri.</p>
            <ul className={chips} aria-label="Mode puzzle">
              {PUZZLE_MODES.map((m) => <li key={m} className={`${chip} bg-white`}>{m}</li>)}
            </ul>
            <div className={tileActions}>
              <Button asChild size="lg" className="bg-ink text-white"><Link to="/puzzle">Mulai puzzle</Link></Button>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
