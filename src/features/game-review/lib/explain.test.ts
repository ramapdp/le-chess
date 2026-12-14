import { describe, expect, it } from 'vitest'
import type { AnalyzedMove, PositionEval } from '@/shared/types/chess'
import { explainMove } from './explain'

const ev = (fen: string, e: PositionEval['lines'][0]['eval'], pv: string[]): PositionEval => ({ fen, lines: [{ eval: e, pv }] })
const mv = (o: Partial<AnalyzedMove>): AnalyzedMove => ({ ply: 1, san: 'x', uci: 'a2a3', eval: { cp: 0 }, best: 'a2a3', label: 'best', ...o })

describe('explainMove', () => {
  it('book: satu kalimat', () => {
    const f = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    expect(explainMove(mv({ label: 'book' }), f, ev(f, { cp: 0 }, []), ev(f, { cp: 0 }, []))).toBe('Langkah teori pembukaan.')
  })

  it('bidak menggantung + langkah terbaik', () => {
    // Putih: Ra1 Ke1; hitam: Ke8 pion b6. Ra5?? bxa5. Terbaik: Ra8+ (bukan tangkapan).
    const fb = '4k3/8/1p6/8/8/8/8/R3K3 w - - 0 1'
    const fa = '4k3/8/1p6/R7/8/8/8/4K3 b - - 1 1'
    const m = mv({ label: 'blunder', uci: 'a1a5', best: 'a1a8' })
    const t = explainMove(m, fb, ev(fb, { cp: 400 }, ['a1a8']), ev(fa, { cp: -400 }, ['b6a5', 'e1e2']))
    expect(t).toContain('Meninggalkan benteng di a5')
    expect(t).toContain('Lebih baik: Ra8+')
    expect(t).toContain('+4.00 → -4.00')
  })

  it('mat terlewat', () => {
    const fb = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
    const t = explainMove(mv({ label: 'miss', uci: 'g1f1', best: 'a1a8' }), fb, ev(fb, { mate: 1 }, ['a1a8']), ev(fb, { cp: 300 }, []))
    expect(t).toContain('Melewatkan mat dalam 1.')
  })

  it('hitam: tanda mat dibalik', () => {
    const f = '4k3/8/8/8/8/8/8/4K3 b - - 0 1'
    const t = explainMove(mv({ ply: 2, label: 'blunder', uci: 'e8d8', best: 'e8f8' }), f, ev(f, { cp: 0 }, []), ev(f, { mate: 2 }, []))
    expect(t).toContain('Memberi lawan mat dalam')
  })
})
