import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { EcoData } from '@/features/openings/lib/buildEco'
import { createEco } from '@/features/openings/lib/eco'
import {
  askHint, expectedMove, fenAt, isFinished, isUserTurn, judge, opponentMove, playCorrect, playOpponent,
  playWrong, reveal, sanAt, sanOf, startTrainer, summary, userStepPly, type TrainerState,
} from './trainer'

const eco = createEco(
  JSON.parse(readFileSync(fileURLToPath(new URL('../../../../public/eco.json', import.meta.url)), 'utf8')) as EcoData,
)
const RUY = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] // 1. e4 e5 2. Nf3 Nc6 3. Bb5
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

function autoplay(s: TrainerState): TrainerState {
  while (!isFinished(s)) s = isUserTurn(s) ? playCorrect(s) : playOpponent(s)
  return s
}

describe('mulai', () => {
  it('putih: giliran pengguna, langkah diharapkan e2e4, tidak ada langkah lawan', () => {
    const s = startTrainer(RUY, 'w')
    expect(isUserTurn(s)).toBe(true)
    expect(expectedMove(s)).toBe('e2e4')
    expect(opponentMove(s)).toBeNull()
    expect(fenAt(s)).toBe(START_FEN)
  })
  it('hitam: lawan melangkah dulu', () => {
    let s = startTrainer(RUY, 'b')
    expect(isUserTurn(s)).toBe(false)
    expect(opponentMove(s)).toBe('e2e4')
    expect(expectedMove(s)).toBeNull()
    s = playOpponent(s)
    expect(isUserTurn(s)).toBe(true)
    expect(expectedMove(s)).toBe('e7e5')
  })
})

describe('hasil per langkah', () => {
  it('semua benar tanpa bantuan -> semua bersih (putih: 3 langkah, hitam: 2 langkah)', () => {
    expect(summary(autoplay(startTrainer(RUY, 'w')))).toEqual({ total: 3, bersih: 3, petunjuk: 0, salah: 0, wrongSteps: [] })
    expect(summary(autoplay(startTrainer(RUY, 'b')))).toEqual({ total: 2, bersih: 2, petunjuk: 0, salah: 0, wrongSteps: [] })
  })

  it('salah lalu benar -> salah, dan penghitung salah direset untuk langkah berikutnya', () => {
    let s = startTrainer(RUY, 'w')
    s = playCorrect(s)
    s = playOpponent(s)
    s = playWrong(s)
    s = playWrong(s)
    s = playCorrect(s)
    expect(s.results).toEqual(['bersih', 'salah'])
    expect(s.wrong).toBe(0)
    expect(summary(autoplay(s))).toEqual({ total: 3, bersih: 2, petunjuk: 0, salah: 1, wrongSteps: [1] })
  })

  it('petunjuk lalu benar -> petunjuk; tingkat naik sampai 2 dan direset tiap langkah', () => {
    let s = startTrainer(RUY, 'w')
    expect(s.hintLevel).toBe(0)
    s = askHint(s)
    expect(s.hintLevel).toBe(1)
    s = askHint(s)
    s = askHint(s)
    expect(s.hintLevel).toBe(2)
    s = playCorrect(s)
    expect(s.results).toEqual(['petunjuk'])
    expect(s.hintLevel).toBe(0)
  })

  it('salah langkah menang atas petunjuk', () => {
    let s = startTrainer(RUY, 'w')
    s = askHint(playWrong(s))
    expect(playCorrect(s).results).toEqual(['salah'])
  })

  it('reveal memainkan langkah yang benar, menandai salah, dan maju', () => {
    const s = reveal(startTrainer(RUY, 'w'))
    expect(s.ply).toBe(1)
    expect(s.results).toEqual(['salah'])
    expect(s.hintLevel).toBe(0)
  })
})

describe('judge (data ECO nyata)', () => {
  it('benar, teori lain, dan di luar teori', () => {
    const white = startTrainer(RUY, 'w')
    expect(judge(white, 'e2e4', eco)).toBe('benar')
    expect(judge(white, 'd2d4', eco)).toBe('teori-lain')
    const black = playOpponent(startTrainer(RUY, 'b'))
    expect(judge(black, 'e7e5', eco)).toBe('benar')
    expect(judge(black, 'c7c5', eco)).toBe('teori-lain')
    expect(judge(black, 'b7b5', eco)).toBe('luar-teori')
  })
})

describe('penjaga keadaan', () => {
  it('fungsi pengguna pada giliran lawan atau setelah selesai mengembalikan keadaan yang sama', () => {
    const opp = startTrainer(RUY, 'b')
    expect(playCorrect(opp)).toBe(opp)
    expect(playWrong(opp)).toBe(opp)
    expect(askHint(opp)).toBe(opp)
    expect(reveal(opp)).toBe(opp)
    const done = autoplay(startTrainer(RUY, 'w'))
    expect(isFinished(done)).toBe(true)
    expect(playOpponent(done)).toBe(done)
    expect(playCorrect(done)).toBe(done)
    expect(expectedMove(done)).toBeNull()
  })
  it('playOpponent pada giliran pengguna tidak melakukan apa-apa', () => {
    const s = startTrainer(RUY, 'w')
    expect(playOpponent(s)).toBe(s)
  })
  it('jalur satu ply untuk putih: satu langkah, lalu selesai', () => {
    const s = playCorrect(startTrainer(['g1h3'], 'w'))
    expect(isFinished(s)).toBe(true)
    expect(summary(s).total).toBe(1)
  })
})

describe('bantu', () => {
  it('userStepPly: ply 0-based langkah pengguna', () => {
    const w = startTrainer(RUY, 'w')
    const b = startTrainer(RUY, 'b')
    expect([0, 1, 2].map((i) => userStepPly(w, i))).toEqual([0, 2, 4])
    expect([0, 1].map((i) => userStepPly(b, i))).toEqual([1, 3])
  })
  it('sanAt dan sanOf', () => {
    expect(sanAt(RUY, 0)).toBe('e4')
    expect(sanAt(RUY, 2)).toBe('Nf3')
    expect(sanAt(RUY, 4)).toBe('Bb5')
    expect(sanOf(START_FEN, 'g1f3')).toBe('Nf3')
  })
})
