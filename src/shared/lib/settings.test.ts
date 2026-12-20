import { describe, expect, it } from 'vitest'
import { parseSettings, THEME_SCRIPT } from './settings'

const run = (stored: string | null) => {
  const dataset: Record<string, string> = {}
  new Function('localStorage', 'document', THEME_SCRIPT)({ getItem: () => stored }, { documentElement: { dataset } })
  return dataset
}

describe('THEME_SCRIPT', () => {
  it('memasang tema tersimpan', () => {
    expect(run('{"board":"kayu","background":"felt","pieces":"glass"}')).toEqual({ board: 'kayu', bg: 'felt', pieces: 'glass', dim: '3d' })
  })
  it('memakai bawaan bila kosong atau rusak', () => {
    const bawaan = { board: 'kain', bg: 'kulit', pieces: 'klasik', dim: '3d' }
    expect(run(null)).toEqual(bawaan)
    expect(run('{rusak')).toEqual(bawaan)
  })
})

describe('parseSettings: engine', () => {
  it('menerima pilihan yang dikenal, selain itu lite', () => {
    expect(parseSettings('{"engine":"full"}').engine).toBe('full')
    expect(parseSettings('{"engine":"torch"}').engine).toBe('lite')
    expect(parseSettings(null).engine).toBe('lite')
  })
})
