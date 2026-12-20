import { createFileRoute } from '@tanstack/react-router'
import { OpeningTrainer } from '@/features/opening-trainer'

type Search = { line?: number; color?: 'w' | 'b'; stop?: number }

const int = (v: unknown, min: number) => {
  const n = v === undefined ? NaN : Number(v)
  return Number.isInteger(n) && n >= min ? n : undefined
}

export const Route = createFileRoute('/coaching/opening')({
  // Kunci dikembalikan eksplisit (undefined bila tak valid): search anak digabung dengan search induk,
  // jadi kunci yang sekadar dihilangkan tetap membawa nilai mentahnya.
  validateSearch: (s: Record<string, unknown>): Search => ({
    line: int(s.line, 0),
    color: s.color === 'w' || s.color === 'b' ? s.color : undefined,
    stop: int(s.stop, 1),
  }),
  component: CoachingOpening,
})

function CoachingOpening() {
  const { line, color, stop } = Route.useSearch()
  return <OpeningTrainer lineId={line} color={color} stop={stop} />
}
