import { Link, useRouterState } from '@tanstack/react-router'
import { DropdownMenu } from 'radix-ui'
import { Bot, ChessKnight, House, Ellipsis, ScanSearch, GraduationCap, Puzzle, TrendingUp, Settings } from 'lucide-react'
import { tr } from '@/shared/i18n'
import { cn } from '@/shared/lib/utils'

const MENU = [
  { to: '/', label: 'Beranda', Icon: House },
  { to: '/review', label: 'Review', Icon: ScanSearch },
  { to: '/coaching', label: 'Coaching', Icon: GraduationCap },
  { to: '/bot', label: 'Bot', Icon: Bot },
  { to: '/puzzle', label: 'Puzzle', Icon: Puzzle },
  { to: '/laporan', label: 'Laporan', Icon: TrendingUp },
] as const

const dock = [
  // Ponsel: dock menempel di bawah.
  'fixed right-0 bottom-0 left-0 z-50 grid grid-cols-5 dock:grid-cols-6 gap-[.15rem] border-t-2 border-line bg-white px-1 pt-2 pb-[calc(.5rem+env(safe-area-inset-bottom))]',
  // Tablet: dock mengambang di tengah bawah.
  'dock:right-auto dock:bottom-4 dock:left-1/2 dock:w-[min(560px,calc(100%_-_2rem))] dock:-translate-x-1/2 dock:rounded-ui dock:border-2 dock:shadow-lip',
  // Desktop: sidebar kiri di bawah logo.
  'desk:top-24 desk:bottom-0 desk:left-0 desk:w-[180px] desk:translate-x-0 desk:auto-rows-min desk:grid-cols-1 desk:content-start desk:gap-[.4rem] desk:rounded-none desk:border-0 desk:bg-black/[.1] desk:px-2 desk:pt-0 desk:pb-4 desk:shadow-none',
].join(' ')
const dockLink = [
  'group flex min-h-14 flex-col items-center justify-center gap-[.1rem] rounded-sm border-2 border-transparent text-xs font-extrabold text-ink',
  'data-[status=active]:text-soft-ink dock:data-[status=active]:border-accent dock:data-[status=active]:bg-soft',
  'max-dock:min-w-0 max-dock:justify-end max-dock:gap-1',
  'desk:min-h-12 desk:flex-row desk:justify-start desk:gap-[.6rem] desk:px-[.6rem] desk:text-sm desk:hover:bg-soft',
].join(' ')

// Ponsel: penanda aktif hanya di belakang ikon, supaya teks panjang tidak menabrak border.
const pill = 'max-dock:grid max-dock:h-7 max-dock:w-12 max-dock:place-items-center max-dock:rounded-full max-dock:group-data-[status=active]:bg-soft max-dock:group-data-[state=open]:bg-soft'
// Ponsel: Bot jadi tombol utama yang menonjol di tengah dock.
const play = 'max-dock:-mt-7 max-dock:mb-1.5 max-dock:grid max-dock:size-15 max-dock:place-items-center max-dock:rounded-[20px] max-dock:bg-accent max-dock:text-white max-dock:shadow-[0_5px_0_0_var(--color-accent-lip),0_0_0_5px_#fff] max-dock:[&>svg]:size-[30px] max-dock:transition-[translate,box-shadow] max-dock:duration-[var(--press-ms)] max-dock:group-active:translate-y-[5px] max-dock:group-active:shadow-[0_0_0_0_var(--color-accent-lip),0_0_0_5px_#fff]'

// Ponsel: lima kolom (Review, Coaching, Bot, Puzzle, Lainnya); sisanya di menu "Lainnya".
const MORE = [MENU[0], MENU[5], { to: '/pengaturan', label: 'Pengaturan', Icon: Settings }] as const
const moreItem = 'flex min-h-11 cursor-pointer items-center gap-[.6rem] rounded-xs px-3 text-sm font-extrabold outline-none data-[highlighted]:bg-paper data-[status=active]:bg-soft data-[status=active]:text-soft-ink'

// Tablet: ikon di kanan atas. Desktop: di dasar sidebar.
const gear = [
  'absolute top-3.5 right-3 flex max-dock:hidden size-11 items-center justify-center rounded-sm border-2 border-transparent font-extrabold text-ink hover:bg-soft data-[status=active]:border-accent data-[status=active]:bg-soft data-[status=active]:text-soft-ink',
  'desk:fixed desk:top-auto desk:right-auto desk:bottom-3 desk:left-2 desk:z-[51] desk:h-12 desk:w-[164px] desk:justify-start desk:gap-[.6rem] desk:px-[.6rem] desk:text-sm',
].join(' ')

/** Bar atas hanya merek; menu ada di dock bawah supaya terjangkau ibu jari. */
export function SiteHeader() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const inMore = MORE.some((m) => m.to === path)
  return (
    <>
      <header className="pt-2 desk:fixed desk:top-0 desk:left-0 desk:z-50 desk:w-[180px] desk:bg-black/[.1] desk:px-2 desk:pb-8">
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
          <Link key={to} to={to} className={cn(dockLink, MORE.some((m) => m.to === to) && 'max-dock:hidden')} activeOptions={{ exact: to === '/' }}>
            <span className={to === '/bot' ? play : pill}><Icon size={22} strokeWidth={2.5} aria-hidden="true" /></span>
            {to === '/bot' ? (
              <>
                <span className="relative z-10 max-w-full truncate dock:hidden">{tr('Main')}</span>
                <span className="max-dock:hidden">{tr(label)}</span>
              </>
            ) : <span className="max-w-full truncate">{tr(label)}</span>}
          </Link>
        ))}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger className={cn(dockLink, 'cursor-pointer dock:hidden')} data-status={inMore ? 'active' : undefined}>
            <span className={pill}><Ellipsis size={22} strokeWidth={2.5} aria-hidden="true" /></span>
            <span className="max-w-full truncate">{tr('Lainnya')}</span>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content side="top" align="end" sideOffset={12} collisionPadding={8} className="z-[60] grid min-w-44 gap-1 rounded-sm border-2 border-line bg-white p-1 text-ink shadow-lip">
              {MORE.map(({ to, label, Icon }) => (
                <DropdownMenu.Item key={to} asChild>
                  <Link to={to} className={moreItem}>
                    <Icon size={20} strokeWidth={2.5} aria-hidden="true" />
                    {tr(label)}
                  </Link>
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </nav>
    </>
  )
}
