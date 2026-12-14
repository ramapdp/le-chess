import { createFileRoute } from '@tanstack/react-router'
import { OpeningExplorer } from '@/features/openings'

export const Route = createFileRoute('/openings')({ component: OpeningExplorer })
