import { createFileRoute } from '@tanstack/react-router'
import { Laporan } from '@/features/progress'

export const Route = createFileRoute('/laporan')({ component: Laporan })
