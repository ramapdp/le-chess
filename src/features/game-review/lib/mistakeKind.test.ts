import { describe, expect, it } from 'vitest'
import type { AnalyzedMove, PositionEval } from '@/shared/types/chess'
import { classifyMistake, KIND_LABEL, KINDS, kindOfMove } from './mistakeKind'

const ev = (fen: string, e: PositionEval['lines'][0]['eval'], pv: string[]): PositionEval => ({ fen, lines: [{ eval: e, pv }] })
const mv = (o: Partial<AnalyzedMove>): AnalyzedMove => ({ ply: 1, san: 'x', uci: 'a2a3', eval: { cp: 0 }, best: 'a2a3', label: 'blunder', ...o })
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('classifyMistake', () => {
  it('mat: melewatkan mat dan memberi mat', () => {
    const fb = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
    expect(classifyMistake(mv({ uci: 'g1f1', best: 'a1a8' }), ev(fb, { mate: 1 }, ['a1a8']), ev(fb, { cp: 300 }, []), fb)).toBe('mat')
    expect(classifyMistake(mv({ ply: 2, uci: 'e8d8', best: 'e8f8' }), ev(fb, { cp: 0 }, []), ev(fb, { mate: 2 }, []), fb)).toBe('mat')
  })

  it('promosi: langkah terbaik promosi, langkah yang dimainkan bukan', () => {
    const fb = '8/P6k/8/8/8/8/8/K7 w - - 0 1'
    const fa = '8/P6k/8/8/8/8/8/1K6 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'a1b1', best: 'a7a8q' }), ev(fb, { cp: 900 }, ['a7a8q']), ev(fa, { cp: 0 }, ['h7g7']), fb)).toBe('promosi')
  })

  it('garpu: yang diizinkan, yang terlewat, dan garpu menang atas menggantung', () => {
    const fb = '4k3/8/8/8/8/2n5/6K1/2Q5 w - - 0 1'
    const fa = '4k3/8/8/8/8/2n5/8/2Q3K1 b - - 0 1'
    expect(classifyMistake(mv({ uci: 'g2g1', best: 'c1c3' }), ev(fb, { cp: 300 }, ['c1c3']), ev(fa, { cp: -900 }, ['c3e2']), fb)).toBe('garpu')

    const fm = '2q1k3/8/8/8/2N5/8/8/4K3 w - - 0 1'
    const fm2 = '2q1k3/8/8/8/2N5/8/4K3/8 b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'e1e2', best: 'c4d6' }), ev(fm, { cp: 900 }, ['c4d6']), ev(fm2, { cp: 0 }, ['e8d7']), fm)).toBe('garpu')

    // Kuda hitam menangkap gajah di e2 sambil menggarpu raja dan ratu: menggantung juga benar, tetapi garpu dicek lebih dulu.
    const fb3 = '4k3/8/8/8/8/2n5/4B3/2Q3K1 w - - 0 1'
    const fa3 = '4k3/8/8/8/8/2n5/4B3/2Q3K1 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'g1h1', best: 'e2d3' }), ev(fb3, { cp: 300 }, ['e2d3']), ev(fa3, { cp: -900 }, ['c3e2', 'g1f1']), fb3)).toBe('garpu')
  })

  it('tusukan: benteng memberi skak, benteng lawan di belakang raja', () => {
    const fb = '4k2r/8/8/8/8/8/8/R3K3 w - - 0 1'
    const fa = '4k2r/8/8/8/8/8/4K3/R7 b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'e1e2', best: 'a1a8' }), ev(fb, { cp: 500 }, ['a1a8']), ev(fa, { cp: 0 }, ['e8d8']), fb)).toBe('tusukan')
  })

  it('serangan-ganda: kuda menyerang satu target, serangan tersingkap benteng menyerang target lain', () => {
    const fb = '2r3k1/4q3/8/8/4N3/8/8/4R1K1 w - - 0 1'
    const fa = '2r3k1/4q3/8/8/4N3/8/8/4R2K b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'g1h1', best: 'e4d6' }), ev(fb, { cp: 600 }, ['e4d6']), ev(fa, { cp: 0 }, ['g8h8']), fb)).toBe('serangan-ganda')
  })

  it('menggantung: bidak ditinggal dan langsung ditangkap', () => {
    const fb = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
    const fa = '4k3/8/1p6/R7/8/8/8/4K3 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'a1a5', best: 'a1a8' }), ev(fb, { cp: 400 }, ['a1a8']), ev(fa, { cp: -400 }, ['b6a5', 'e1e2']), fb)).toBe('menggantung')
  })

  it('peluang-material: garis terbaik menang ratu, tidak dimainkan', () => {
    const fb = '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1'
    const fa = '4k3/8/8/3q4/8/8/4K3/3R4 b - - 1 1'
    expect(classifyMistake(mv({ label: 'miss', uci: 'e1e2', best: 'd1d5' }), ev(fb, { cp: 800 }, ['d1d5', 'e8e7']), ev(fa, { cp: 0 }, ['e8e7']), fb)).toBe('peluang-material')
  })

  it('tukar-rugi: balasan pertama bukan tangkapan, tetapi 4 ply kemudian benteng hilang', () => {
    const fb = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
    const fa = '4k3/8/1p6/8/R7/8/8/4K3 b - - 1 1'
    expect(classifyMistake(mv({ uci: 'a1a4', best: 'a1a8' }), ev(fb, { cp: 400 }, ['a1a8', 'e8d7']), ev(fa, { cp: -400 }, ['e8d7', 'a4a5', 'b6a5', 'e1e2']), fb)).toBe('tukar-rugi')
  })

  it('posisi: tanpa taktik dan tanpa kehilangan material', () => {
    const fa = 'rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1'
    expect(classifyMistake(mv({ uci: 'a2a3', best: 'e2e4' }), ev(START, { cp: 30 }, ['e2e4', 'e7e5']), ev(fa, { cp: -20 }, ['e7e5', 'h2h3', 'g8f6', 'h3h4']), START)).toBe('posisi')
  })

  it('FEN atau garis tidak valid jatuh ke posisi, tidak melempar', () => {
    expect(classifyMistake(mv({}), { fen: 'x', lines: [] }, { fen: 'x', lines: [] }, 'x')).toBe('posisi')
  })
})

describe('kindOfMove', () => {
  const fb = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
  it('memakai fens[ply-1], evals[ply-1] dan evals[ply]', () => {
    const r = { fens: [fb], evals: [ev(fb, { mate: 1 }, ['a1a8']), ev(fb, { cp: 300 }, [])] }
    expect(kindOfMove(r, mv({ uci: 'g1f1', best: 'a1a8' }))).toBe('mat')
  })
  it('data kurang jatuh ke posisi', () => {
    expect(kindOfMove({ fens: [fb], evals: [] }, mv({}))).toBe('posisi')
    expect(kindOfMove({ fens: [], evals: [] }, mv({}))).toBe('posisi')
  })
})

describe('KIND_LABEL', () => {
  it('ada nama untuk setiap kategori', () => {
    for (const k of KINDS) expect(KIND_LABEL[k]).toBeTruthy()
  })
})
