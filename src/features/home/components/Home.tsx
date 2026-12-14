import { Link } from '@tanstack/react-router'
import { Chess } from 'chess.js'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { LabelBadge } from '@/features/game-review'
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

export function Home() {
  return (
    <main className="home">
      <section className="home-hero" aria-labelledby="hero-title">
        <div className="wrap">
          <h1 id="hero-title">
            Salah itu bagian dari belajar.
            <span className="stamp" aria-hidden="true" />
          </h1>
          <p className="lead">Tempel PGN dan Stockfish menandai tiap langkahmu. Latih bukaan dan pecahkan puzzle sampai tak ada lagi langkah yang salah.</p>
        </div>
        <div className="rank" aria-hidden="true" />
      </section>

      <div className="wrap home-work">
        <section className="home-review" aria-labelledby="review-title">
          <Board fen={SHOWCASE.fen} lastMove={SHOWCASE.lastMove} bestMove="b3b8" />
          <h2 id="review-title">Review game</h2>
          <p className="home-caption">
            <LabelBadge label="brilliant" />
            <span><strong>16. Qb8+</strong> ratu dikorbankan, mat dua langkah kemudian. Review menandai langkah seperti ini di gamemu.</span>
          </p>
          <Button asChild size="lg" className="bg-[var(--color-ink)] text-white"><Link to="/review">Tempel PGN</Link></Button>
        </section>

        <div className="home-side">
          <section className="home-train" aria-labelledby="train-title">
            <h2 id="train-title">Latih bukaan</h2>
            <p>Mainkan jalur bukaan langkah demi langkah. Coach memberi petunjuk dan koreksi, lalu Stockfish menilai.</p>
            <ul className="chips" aria-label="Contoh jalur bukaan">
              {SAMPLE_LINE.map((m) => <li key={m} className="chip chip-done">{m}</li>)}
              <li className="chip chip-next" aria-hidden="true">…</li>
            </ul>
            <div className="home-train-actions">
              <Button asChild size="lg" className="bg-[var(--color-ink)] text-white"><Link to="/latihan">Pilih bukaan</Link></Button>
            </div>
          </section>
          <section className="home-train home-puzzle" aria-labelledby="puzzle-title">
            <h2 id="puzzle-title">Puzzle</h2>
            <p>Cari langkah terbaik dari posisi nyata. Pilih puzzle berating, adu cepat di Rush, atau ulangi kesalahan dari gamemu sendiri.</p>
            <ul className="chips" aria-label="Mode puzzle">
              {PUZZLE_MODES.map((m) => <li key={m} className="chip">{m}</li>)}
            </ul>
            <div className="home-train-actions">
              <Button asChild size="lg" className="bg-[var(--color-ink)] text-white"><Link to="/puzzle">Mulai puzzle</Link></Button>
            </div>
          </section>
          <RecentGames />
        </div>
      </div>
    </main>
  )
}
