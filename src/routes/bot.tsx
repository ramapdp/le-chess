import { createFileRoute } from '@tanstack/react-router'
import { PlayBot } from '@/features/bot'

export const Route = createFileRoute('/bot')({ component: PlayBot })
