import { createFileRoute } from '@tanstack/react-router'
import { CoachingHome } from '@/features/coaching'

export const Route = createFileRoute('/coaching/')({ component: CoachingHome })
