import { createFileRoute } from '@tanstack/react-router'
import { Puzzles } from '@/features/puzzles'

export const Route = createFileRoute('/puzzle')({ component: Puzzles })
