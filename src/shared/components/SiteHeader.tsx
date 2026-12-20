import { Link } from '@tanstack/react-router'
import { ChessKnight, House, ScanSearch, GraduationCap, Puzzle, TrendingUp } from 'lucide-react'

const MENU = [
  { to: '/', label: 'Beranda', Icon: House },
  { to: '/review', label: 'Review', Icon: ScanSearch },
  { to: '/coaching', label: 'Coaching', Icon: GraduationCap },
  { to: '/puzzle', label: 'Puzzle', Icon: Puzzle },
  { to: '/laporan', label: 'Laporan', Icon: TrendingUp },
] as const

const dock = [
  // Ponsel: dock menempel di bawah.
  'fixed right-0 bottom-0 left-0 z-50 grid grid-cols-5 gap-[.35rem] border-t-3 border-ink bg-paper px-2 pt-2 pb-[calc(.5rem+env(safe-area-inset-bottom))]',
  // Tablet: dock mengambang di tengah bawah.
  'dock:right-auto dock:bottom-4 dock:left-1/2 dock:w-[min(560px,calc(100%_-_2rem))] dock:-translate-x-1/2 dock:rounded-ui dock:border-3 dock:shadow-lip',
  // Desktop: sidebar kiri di bawah logo.
  'desk:top-24 desk:bottom-0 desk:left-0 desk:w-[220px] desk:translate-x-0 desk:auto-rows-min desk:grid-cols-1 desk:content-start desk:gap-[.4rem] desk:rounded-none desk:border-0 desk:border-r-3 desk:bg-hero-b/40 desk:backdrop-blur-xl desk:backdrop-saturate-150 desk:px-3 desk:pt-0 desk:pb-4 desk:shadow-none',
].join(' ')
const dockLink = [
  'flex min-h-14 flex-col items-center justify-center gap-[.1rem] rounded-sm border-3 border-transparent text-xs font-extrabold text-ink',
  'data-[status=active]:border-ink data-[status=active]:bg-gold data-[status=active]:shadow-lip-sm',
  'desk:min-h-12 desk:flex-row desk:justify-start desk:gap-[.8rem] desk:px-[.9rem] desk:text-base desk:text-white desk:hover:bg-hero-a desk:data-[status=active]:bg-gold desk:data-[status=active]:text-ink',
].join(' ')

/** Bar atas hanya merek; menu ada di dock bawah supaya terjangkau ibu jari. */
export function SiteHeader() {
  return (
    <>
      <header className="text-white desk:fixed desk:top-0 desk:left-0 desk:z-50 desk:w-[220px] desk:border-r-3 desk:border-ink desk:bg-hero-b/40 desk:backdrop-blur-xl desk:backdrop-saturate-150 desk:px-2 desk:pt-2 desk:pb-8">
        <Link to="/" className="ml-[max(0px,calc((100%_-_1100px)/2))] flex min-h-14 w-fit items-center gap-[.6rem] px-4 py-2 text-[1.35rem] font-black tracking-[-.03em] desk:ml-0" aria-label="le-chess, ke beranda">
          <span className="grid size-10 -rotate-6 place-items-center rounded-sm border-3 border-ink bg-gold text-ink shadow-lip-sm" aria-hidden="true"><ChessKnight size={26} strokeWidth={2.5} /></span>
          le-chess
        </Link>
      </header>
      <nav className={dock} aria-label="Utama">
        {MENU.map(({ to, label, Icon }) => (
          <Link key={to} to={to} className={dockLink} activeOptions={{ exact: to === '/' }}>
            <Icon size={22} strokeWidth={2.5} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </>
  )
}
