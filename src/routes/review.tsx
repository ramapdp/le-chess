import { createFileRoute } from '@tanstack/react-router'
import { ReviewWorkbench } from '@/features/game-review'

export const Route = createFileRoute('/review')({
  validateSearch: (s: Record<string, unknown>): { game?: string } => (typeof s.game === 'string' ? { game: s.game } : {}),
  component: Review,
})

function Review() {
  return <ReviewWorkbench gameId={Route.useSearch().game} />
}
