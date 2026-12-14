import { createFileRoute } from '@tanstack/react-router'
import { OpeningTrainer } from '@/features/opening-trainer'

type Search = { line?: number; color?: 'w' | 'b' }

export const Route = createFileRoute('/latihan')({
  // Kunci dikembalikan eksplisit (undefined bila tak valid): search anak digabung dengan search induk,
  // jadi kunci yang sekadar dihilangkan tetap membawa nilai mentahnya.
  validateSearch: (s: Record<string, unknown>): Search => {
    const n = s.line === undefined ? NaN : Number(s.line)
    return {
      line: Number.isInteger(n) && n >= 0 ? n : undefined,
      color: s.color === 'w' || s.color === 'b' ? s.color : undefined,
    }
  },
  component: Latihan,
})

function Latihan() {
  const { line, color } = Route.useSearch()
  return <OpeningTrainer lineId={line} color={color} />
}
