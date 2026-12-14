import { USER_KEYS } from '@/features/game-review'
import type { Color } from '@/shared/types/chess'

const norm = (s: string) => s.trim().toLowerCase()

/** Sisi pemain di game ini, dicocokkan dari nama di PGN; null bila tidak ada yang cocok. */
export function sideOf(white: string, black: string, usernames: string[]): Color | null {
  const names = usernames.map(norm).filter(Boolean)
  if (names.includes(norm(white))) return 'w'
  if (names.includes(norm(black))) return 'b'
  return null
}

/** Username yang pernah dipakai untuk import (Lichess dan Chess.com). */
export function loadUsernames(kv: Pick<Storage, 'getItem'>): string[] {
  const out: string[] = []
  for (const key of Object.values(USER_KEYS)) {
    try {
      const v = kv.getItem(key)
      if (v) out.push(v)
    } catch {
      // penyimpanan tidak tersedia
    }
  }
  return out
}
