import { createFileRoute } from '@tanstack/react-router'
import { Drills } from '@/features/coaching'

export const Route = createFileRoute('/coaching/middle')({
  validateSearch: (s: Record<string, unknown>): { drill?: string } => (typeof s.drill === 'string' ? { drill: s.drill } : {}),
  component: Page,
})

function Page() {
  const { drill } = Route.useSearch()
  return <Drills key={drill} kind="middle" drillId={drill} />
}
