import { Link } from '@tanstack/react-router'
import { BookOpen, Crown, Swords } from 'lucide-react'
import { card, page, press } from '@/shared/lib/ui'
import { cn } from '@/shared/lib/utils'
import { tr } from '@/shared/i18n'

const AREAS = [
  { to: '/coaching/opening', title: 'Opening', Icon: BookOpen, text: 'Hafalkan jalur bukaan langkah demi langkah dari ribuan varian. Coach memberi petunjuk dan koreksi.' },
  { to: '/coaching/middle', title: 'Middle game', Icon: Swords, text: 'Mainkan posisi bertema (struktur pion, serangan raja, pusat tertutup) melawan Stockfish dengan penilaian tiap langkah.' },
  { to: '/coaching/endgame', title: 'Endgame', Icon: Crown, text: 'Kuasai teknik akhir permainan klasik: mat dasar, oposisi, Lucena, Philidor, dan lainnya.' },
] as const

export function CoachingHome() {
  return (
    <main className={page}>
      <h1>{tr('Coaching')}</h1>
      <p className="font-bold">{tr('Pilih fase permainan yang ingin dilatih.')}</p>
      <ul className="grid gap-5 min-[760px]:grid-cols-3">
        {AREAS.map(({ to, title, Icon, text }) => (
          <li key={to}>
            <Link to={to} className={cn(card, press, 'grid h-full content-start gap-2 p-5 text-ink shadow-lip-sm hover:bg-soft')}>
              <Icon size={32} strokeWidth={2.5} aria-hidden="true" />
              <strong className="text-2xl font-black">{tr(title)}</strong>
              <span className="font-bold">{tr(text)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
