import { createFileRoute, redirect } from '@tanstack/react-router'

// Alamat lama: menu Latihan kini bagian dari Coaching. Parameter diteruskan; rute baru yang memvalidasinya.
export const Route = createFileRoute('/latihan')({
  validateSearch: (s: Record<string, unknown>) => s as { line?: number; color?: 'w' | 'b'; stop?: number },
  beforeLoad: ({ search }) => { throw redirect({ to: '/coaching/opening', search }) },
})
