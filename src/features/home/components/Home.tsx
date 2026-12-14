import { Link } from '@tanstack/react-router'
import { RecentGames } from './RecentGames'

export function Home() {
  return (
    <main className="page">
      <section className="hero">
        <h1>le-chess</h1>
        <p>Analisis game catur dengan Stockfish langsung di browsermu, lalu latih bukaanmu.</p>
      </section>
      <div className="feature-grid">
        <Link to="/review" className="feature-card">
          <h2>Review game</h2>
          <p>Tempel PGN, lihat label tiap langkah, akurasi, dan bukaan yang dimainkan.</p>
        </Link>
        <Link to="/openings" className="feature-card">
          <h2>Jelajah bukaan</h2>
          <p>Telusuri jalur bukaan beserta nama dan kode ECO-nya.</p>
        </Link>
        <Link to="/latihan" className="feature-card">
          <h2>Latih bukaan</h2>
          <p>Mainkan jalur bukaan langkah demi langkah dengan coach: petunjuk, koreksi, dan penilaian Stockfish.</p>
        </Link>
      </div>
      <RecentGames />
    </main>
  )
}
