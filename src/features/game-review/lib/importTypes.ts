export type ImportedGame = {
  id: string
  white: string
  black: string
  whiteRating?: number
  blackRating?: number
  result: '1-0' | '0-1' | '1/2-1/2' | '*'
  speed: string
  createdAt: number
  pgn: string
}

export type ImportErrorCode = 'invalid' | 'not-found' | 'rate-limit' | 'network'

export class ImportError extends Error {
  constructor(public code: ImportErrorCode) {
    super(code)
  }
}

export const isValidUsername = (u: string) => /^[A-Za-z0-9_-]{2,30}$/.test(u)

/** Kunci localStorage username terakhir per sumber; dipakai juga untuk mengenali sisi pemain di laporan. */
export const USER_KEYS = { lichess: 'le-chess:lichess-user', chesscom: 'le-chess:chesscom-user' } as const
