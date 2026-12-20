import { Link } from '@tanstack/react-router'
import { ChessKnight, House, ScanSearch, GraduationCap, Puzzle, TrendingUp, Settings } from 'lucide-react'
import { tr } from '@/shared/i18n'

const MENU = [
  { to: '/', label: 'Beranda', Icon: House },
  { to: '/review', label: 'Review', Icon: ScanSearch },
  { to: '/coaching', label: 'Coaching', Icon: GraduationCap },
  { to: '/puzzle', label: 'Puzzle', Icon: Puzzle },
  { to: '/laporan', label: 'Laporan', Icon: TrendingUp },
] as const

const dock = [
  // Ponsel: dock menempel di bawah.
  'fixed right-0 bottom-0 left-0 z-50 grid grid-cols-5 gap-[.35rem] border-t-2 border-line bg-white px-2 pt-2 pb-[calc(.5rem+env(safe-area-inset-bottom))]',
  // Tablet: dock mengambang di tengah bawah.
  'dock:right-auto dock:bottom-4 dock:left-1/2 dock:w-[min(560px,calc(100%_-_2rem))] dock:-translate-x-1/2 dock:rounded-ui dock:border-2 dock:shadow-lip',
  // Desktop: sidebar kiri di bawah logo.
  'desk:top-24 desk:bottom-0 desk:left-0 desk:w-[180px] desk:translate-x-0 desk:auto-rows-min desk:grid-cols-1 desk:content-start desk:gap-[.4rem] desk:rounded-none desk:border-0 desk:bg-black/[.1] desk:px-2 desk:pt-0 desk:pb-4 desk:shadow-none',
].join(' ')
const dockLink = [
  'flex min-h-14 flex-col items-center justify-center gap-[.1rem] rounded-sm border-2 border-transparent text-xs font-extrabold text-ink',
  'data-[status=active]:border-accent data-[status=active]:bg-soft data-[status=active]:text-soft-ink',
  'desk:min-h-12 desk:flex-row desk:justify-start desk:gap-[.6rem] desk:px-[.6rem] desk:text-sm desk:hover:bg-soft',
].join(' ')

// Ponsel/tablet: ikon di kanan atas. Desktop: di dasar sidebar.
const gear = [
  'absolute top-2 right-3 flex size-11 items-center justify-center rounded-sm border-2 border-transparent font-extrabold text-ink hover:bg-soft data-[status=active]:border-accent data-[status=active]:bg-soft data-[status=active]:text-soft-ink',
  'desk:fixed desk:top-auto desk:right-auto desk:bottom-3 desk:left-2 desk:z-[51] desk:h-12 desk:w-[164px] desk:justify-start desk:gap-[.6rem] desk:px-[.6rem] desk:text-sm',
].join(' ')

/** Bar atas hanya merek; menu ada di dock bawah supaya terjangkau ibu jari. */
export function SiteHeader() {
  return (
    <>
      <header className="desk:fixed desk:top-0 desk:left-0 desk:z-50 desk:w-[180px] desk:bg-black/[.1] desk:px-2 desk:pt-2 desk:pb-8">
        <Link to="/" className="ml-[max(0px,calc((100%_-_1100px)/2))] flex min-h-14 w-fit items-center gap-[.6rem] px-4 py-2 text-[1.35rem] font-black tracking-[-.03em] desk:ml-0 desk:gap-2 desk:px-1 desk:text-[1.15rem]" aria-label={tr('le-chess, ke beranda')}>
          <span className="grid size-10 -rotate-6 place-items-center rounded-sm border-2 border-accent bg-accent text-white shadow-[0_var(--lip-sm)_0_0_var(--color-accent-lip)]" aria-hidden="true"><ChessKnight size={26} strokeWidth={2.5} /></span>
          le-chess
        </Link>
      </header>
      <Link to="/pengaturan" className={gear} aria-label={tr('Pengaturan')}>
        <Settings size={22} strokeWidth={2.5} aria-hidden="true" />
        <span className="max-desk:hidden">{tr('Pengaturan')}</span>
      </Link>
      <nav className={dock} aria-label={tr('Utama')}>
        {MENU.map(({ to, label, Icon }) => (
          <Link key={to} to={to} className={dockLink} activeOptions={{ exact: to === '/' }}>
            <Icon size={22} strokeWidth={2.5} aria-hidden="true" />
            <span>{tr(label)}</span>
          </Link>
        ))}
      </nav>
    </>
  )
}
