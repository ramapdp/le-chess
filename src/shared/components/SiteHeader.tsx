import { Link } from '@tanstack/react-router'

export function SiteHeader() {
  return (
    <header className="site-header">
      <nav aria-label="Utama">
        <Link to="/" className="site-logo">le-chess</Link>
        <Link to="/review" className="site-link">Review</Link>
        <Link to="/latihan" className="site-link">Latihan</Link>
      </nav>
    </header>
  )
}
