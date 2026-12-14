import { createFileRoute } from '@tanstack/react-router'
import { Puzzles } from '@/features/puzzles'
import { PHASES, type Phase } from '@/shared/lib/phase'

type Search = { mode?: 'rated' | 'rush' | 'own'; phase?: Phase }

export const Route = createFileRoute('/puzzle')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    mode: s.mode === 'rated' || s.mode === 'rush' || s.mode === 'own' ? s.mode : undefined,
    phase: PHASES.find((p) => p === s.phase),
  }),
  component: PuzzleRoute,
})

function PuzzleRoute() {
  const { mode, phase } = Route.useSearch()
  // key: tautan dari laporan harus memulai ulang sesi walau halaman sudah terbuka.
  return <Puzzles key={`${mode}-${phase}`} mode={mode} phase={phase} />
}
