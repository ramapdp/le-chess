import { createFileRoute } from '@tanstack/react-router'
import { KINDS, type Kind } from '@/features/game-review'
import { Puzzles } from '@/features/puzzles'
import { PHASES, type Phase } from '@/shared/lib/phase'

type Search = { mode?: 'rated' | 'rush' | 'own'; phase?: Phase; kind?: Kind }

export const Route = createFileRoute('/puzzle')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    mode: s.mode === 'rated' || s.mode === 'rush' || s.mode === 'own' ? s.mode : undefined,
    phase: PHASES.find((p) => p === s.phase),
    kind: KINDS.find((k) => k === s.kind),
  }),
  component: PuzzleRoute,
})

function PuzzleRoute() {
  const { mode, phase, kind } = Route.useSearch()
  // key: tautan dari laporan atau chip harus memulai ulang sesi walau halaman sudah terbuka.
  return <Puzzles key={`${mode}-${phase}-${kind}`} mode={mode} phase={phase} kind={kind} />
}
