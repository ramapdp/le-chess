import { afterEach, describe, expect, it } from 'vitest'
import { retranslate } from '@/features/game-review'
import { BACKGROUNDS, BOARDS, PIECES_3D, SOUND_EVENTS, SOUNDS } from '@/shared/lib/settings'
import { inIndonesian, setLang, tr } from '.'
import { MESSAGES } from './messages'

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()

afterEach(() => setLang('id'))

describe('terjemahan', () => {
  it('tiap terjemahan memakai parameter yang sama dengan kuncinya', () => {
    for (const [key, texts] of Object.entries(MESSAGES)) {
      for (const text of texts) {
        expect(text, key).not.toBe('')
        expect(placeholders(text), key).toEqual(placeholders(key))
      }
    }
  })

  it('semua nama pilihan di Pengaturan punya terjemahan, kecuali nama set bidak', () => {
    const labels = [BOARDS, BACKGROUNDS, SOUND_EVENTS, SOUNDS, PIECES_3D].flatMap((o) => Object.values<string>(o))
    expect(labels.filter((l) => !Object.hasOwn(MESSAGES, l))).toEqual([])
  })

  it('memakai bahasa aktif, dan Indonesia sebagai bawaan', () => {
    expect(tr('Putih ')).toBe('Putih')
    setLang('fr')
    expect(tr('Lebih baik: {san}.', { san: 'Nf3' })).toBe('Meilleur : Nf3.')
    expect(inIndonesian(() => tr('Beranda'))).toBe('Beranda')
    expect(tr('Beranda')).toBe('Accueil')
  })

  it('menerjemahkan penjelasan yang tersimpan dalam bahasa Indonesia', () => {
    const saved = 'Blunder: peluangmu turun drastis. Meninggalkan kuda di f3 tanpa perlindungan memadai: lawan menangkapnya dengan Bxf3. Evaluasi +0.34 → -1.20.'
    expect(retranslate(saved)).toBe(saved)
    setLang('en')
    expect(retranslate(saved)).toBe('Blunder: your chances collapsed. Leaves a knight on f3 poorly defended: the opponent takes it with Bxf3. Evaluation +0.34 → -1.20.')
    expect(retranslate('Teks lama yang tidak dikenal.')).toBe('Teks lama yang tidak dikenal.')
  })
})
