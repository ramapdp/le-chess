import { Link } from '@tanstack/react-router'
import { ChessKnight, House, ScanSearch, Dumbbell, Puzzle, TrendingUp } from 'lucide-react'

const MENU = [
  { to: '/', label: 'Beranda', Icon: House },
  { to: '/review', label: 'Review', Icon: ScanSearch },
  { to: '/latihan', label: 'Latihan', Icon: Dumbbell },
  { to: '/puzzle', label: 'Puzzle', Icon: Puzzle },
  { to: '/laporan', label: 'Laporan', Icon: TrendingUp },
] as const

/** Bar atas hanya merek; menu ada di dock bawah supaya terjangkau ibu jari. */
export function SiteHeader() {
  return (
    <>
      <header className="site-header">
        <Link to="/" className="site-logo" aria-label="le-chess, ke beranda">
          <span className="site-knight" aria-hidden="true"><ChessKnight size={26} strokeWidth={2.5} /></span>
          le-chess
        </Link>
      </header>
      <nav className="site-dock" aria-label="Utama">
        {MENU.map(({ to, label, Icon }) => (
          <Link key={to} to={to} className="dock-link" activeOptions={{ exact: to === '/' }}>
            <Icon size={22} strokeWidth={2.5} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </>
  )
}
