import { describe, expect, it } from 'vitest'
import { coachMessage } from './coach'

describe('coachMessage', () => {
  it('mulai', () => {
    expect(coachMessage({ kind: 'start', name: 'Ruy Lopez', steps: 3 })).toBe('Latihan Ruy Lopez: 3 langkah untukmu.')
  })
  it('benar', () => {
    expect(coachMessage({ kind: 'correct', san: 'Nf3' })).toBe('Benar: Nf3.')
  })
  it('teori lain, dengan dan tanpa nama bukaan', () => {
    expect(coachMessage({ kind: 'alternate', san: 'Nc3', opening: 'Vienna Game' })).toBe(
      'Nc3 juga langkah teori (Vienna Game), tetapi bukan jalur ini. Coba lagi.',
    )
    expect(coachMessage({ kind: 'alternate', san: 'Nc3', opening: null })).toBe(
      'Nc3 juga langkah teori, tetapi bukan jalur ini. Coba lagi.',
    )
  })
  it('sedang menilai', () => {
    expect(coachMessage({ kind: 'judging' })).toBe('Coach sedang menilai…')
  })
  it('di luar teori, dinilai: label, penurunan dibulatkan, dan langkah yang lebih baik', () => {
    expect(
      coachMessage({
        kind: 'offTheory', san: 'h5',
        deviation: { label: 'mistake', loss: 13.6, best: 'Nf3', isBest: false },
      }),
    ).toBe('h5 keluar dari teori. Stockfish menilainya Mistake (peluang menang turun ±14%). Langkah yang lebih baik: Nf3. Coba lagi.')
  })
  it('di luar teori, langkah terbaik engine', () => {
    expect(
      coachMessage({
        kind: 'offTheory', san: 'Nf3',
        deviation: { label: 'best', loss: 0, best: 'Nf3', isBest: true },
      }),
    ).toBe('Nf3 keluar dari teori. Langkah kuat menurut Stockfish, tetapi bukan teori jalur ini. Coba lagi.')
  })
  it('di luar teori, engine tidak tersedia', () => {
    expect(coachMessage({ kind: 'offTheory', san: 'h5', deviation: null })).toBe('h5 bukan langkah teori. Coba lagi.')
  })
  it('petunjuk dua tingkat', () => {
    expect(coachMessage({ kind: 'hint', level: 1 })).toBe('Coba gerakkan bidak di petak yang disorot.')
    expect(coachMessage({ kind: 'hint', level: 2 })).toBe('Langkahnya ditunjukkan panah.')
  })
  it('tampilkan langkah', () => {
    expect(coachMessage({ kind: 'reveal', san: 'Bb5' })).toBe('Langkah jalur ini: Bb5.')
  })
  it('selesai, dengan dan tanpa nama bukaan', () => {
    expect(coachMessage({ kind: 'finished', bersih: 2, total: 3, opening: 'Ruy Lopez' })).toBe(
      'Jalur selesai: Ruy Lopez. 2 dari 3 langkah benar tanpa bantuan.',
    )
    expect(coachMessage({ kind: 'finished', bersih: 0, total: 1, opening: null })).toBe(
      'Jalur selesai. 0 dari 1 langkah benar tanpa bantuan.',
    )
  })
})

describe('coachMessage fase main', () => {
  const dev = (label: 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder', loss = 0) => ({ label, loss, best: 'Nf3', isBest: label === 'best' })
  it('graded: label saja untuk langkah baik', () => {
    expect(coachMessage({ kind: 'graded', san: 'e4', deviation: dev('best') })).toBe('e4: Best.')
    expect(coachMessage({ kind: 'graded', san: 'e4', deviation: dev('good', 3) })).toBe('e4: Good.')
  })
  it('graded: Inaccuracy, Mistake, Blunder menambah penurunan dan langkah lebih baik', () => {
    expect(coachMessage({ kind: 'graded', san: 'h5', deviation: dev('mistake', 13.6) })).toBe(
      'h5: Mistake. Peluang menang turun ±14%. Langkah yang lebih baik: Nf3.',
    )
    expect(coachMessage({ kind: 'graded', san: 'h5', deviation: dev('inaccuracy', 6) })).toContain('Langkah yang lebih baik: Nf3.')
    expect(coachMessage({ kind: 'graded', san: 'h5', deviation: dev('blunder', 40) })).toContain('±40%')
  })
  it('lawan, ulangi, engine', () => {
    expect(coachMessage({ kind: 'opponent', san: 'Nc6' })).toBe('Lawan memainkan Nc6.')
    expect(coachMessage({ kind: 'undo' })).toBe('Langkah dibatalkan. Giliranmu lagi.')
    expect(coachMessage({ kind: 'engineDown' })).toBe('Stockfish tidak tersedia, lawan tidak bisa melangkah.')
  })
  it('akhir game', () => {
    expect(coachMessage({ kind: 'ended', end: { result: 'menang', reason: 'skakmat' } })).toBe('Skakmat, kamu menang.')
    expect(coachMessage({ kind: 'ended', end: { result: 'kalah', reason: 'skakmat' } })).toBe('Skakmat, kamu kalah.')
    expect(coachMessage({ kind: 'ended', end: { result: 'kalah', reason: 'menyerah' } })).toBe('Kamu menyerah.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'pat' } })).toBe('Remis karena pat.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'material' } })).toBe('Remis karena material tak cukup.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'pengulangan' } })).toBe('Remis karena tiga kali pengulangan.')
    expect(coachMessage({ kind: 'ended', end: { result: 'remis', reason: 'lima-puluh' } })).toBe('Remis karena aturan 50 langkah.')
  })
})
