import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import type { MoveEval } from '@/shared/types/chess'
import { fenOf, gameStatus, LEVELS, pgnOf, pickMove, queenPromo, tally } from './play'

const L = (uci: string, e: MoveEval) => ({ uci, eval: e })
const cp = (n: number): MoveEval => ({ cp: n })

describe('LEVELS', () => {
  it('nilai sesuai spec', () => {
    expect(LEVELS).toEqual({
      kuat: { pickSecond: 0, maxLoss: 0 },
      sedang: { pickSecond: 0.25, maxLoss: 10 },
      mudah: { pickSecond: 0.5, maxLoss: 25 },
    })
  })
})

describe('pickMove', () => {
  const lines = [L('a', cp(50)), L('b', cp(40))]
  it('kuat selalu baris pertama', () => {
    expect(pickMove(lines, 'kuat', 'w', () => 0)).toBe('a')
  })
  it('sedang: baris kedua hanya bila rng di bawah peluang', () => {
    expect(pickMove(lines, 'sedang', 'w', () => 0.1)).toBe('b')
    expect(pickMove(lines, 'sedang', 'w', () => 0.3)).toBe('a')
  })
  it('mudah: peluang 0.5', () => {
    expect(pickMove(lines, 'mudah', 'w', () => 0.4)).toBe('b')
    expect(pickMove(lines, 'mudah', 'w', () => 0.6)).toBe('a')
  })
  it('kerugian di atas batas: tetap baris pertama', () => {
    expect(pickMove([L('a', cp(300)), L('b', cp(-300))], 'mudah', 'w', () => 0)).toBe('a')
  })
  it('baris kedua yang kalah skakmat tidak pernah dipilih', () => {
    expect(pickMove([L('a', cp(0)), L('b', { mate: -1 })], 'mudah', 'w', () => 0)).toBe('a')
  })
  it('satu baris saja: pakai baris itu', () => {
    expect(pickMove([L('a', cp(0))], 'mudah', 'w', () => 0)).toBe('a')
  })
  it('hitam: arah kerugian dari sudut pandang hitam', () => {
    // bagi hitam, cp -300 -> +300 adalah kerugian besar (bila arah salah, kerugian dihitung 0 dan 'b' terpilih)
    expect(pickMove([L('a', cp(-300)), L('b', cp(300))], 'mudah', 'b', () => 0)).toBe('a')
    expect(pickMove([L('a', cp(-50)), L('b', cp(-45))], 'mudah', 'b', () => 0)).toBe('b')
  })
})

describe('gameStatus', () => {
  const FOOLS = ['f2f3', 'e7e5', 'g2g4', 'd8h4'] // putih skakmat
  it('skakmat: kalah/menang tergantung warna pengguna', () => {
    expect(gameStatus(FOOLS, 'w')).toEqual({ result: 'kalah', reason: 'skakmat' })
    expect(gameStatus(FOOLS, 'b')).toEqual({ result: 'menang', reason: 'skakmat' })
  })
  it('pat', () => {
    expect(gameStatus([], 'w', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual({ result: 'remis', reason: 'pat' })
  })
  it('material tak cukup', () => {
    expect(gameStatus([], 'w', 'k7/8/8/8/8/8/8/K7 w - - 0 1')).toEqual({ result: 'remis', reason: 'material' })
  })
  it('tiga kali pengulangan', () => {
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    expect(gameStatus([...shuffle, ...shuffle], 'w')).toEqual({ result: 'remis', reason: 'pengulangan' })
    expect(gameStatus(shuffle, 'w')).toBeNull()
  })
  it('aturan 50 langkah (lewat startFen)', () => {
    expect(gameStatus(['e1e2'], 'w', '4k3/8/8/8/8/8/8/R3K3 w - - 99 80')).toEqual({ result: 'remis', reason: 'lima-puluh' })
  })
  it('game berjalan: null', () => {
    expect(gameStatus(['e2e4', 'e7e5'], 'w')).toBeNull()
  })
})

describe('tally', () => {
  it('menghitung semua label, yang tak muncul bernilai 0', () => {
    const t = tally(['best', 'best', 'blunder', 'good'])
    expect(t).toMatchObject({ best: 2, blunder: 1, good: 1, mistake: 0, brilliant: 0 })
  })
})

describe('pgnOf', () => {
  const moves = ['e2e4', 'e7e5', 'g1f3']
  it('game berjalan: Result * dan nama pemain', () => {
    const pgn = pgnOf(moves, null, 'w')
    expect(pgn).toContain('[Result "*"]')
    expect(pgn).toContain('[White "Kamu"]')
    expect(pgn).toContain('[Black "Stockfish"]')
  })
  it('hitam sebagai pengguna: nama pemain tertukar', () => {
    const pgn = pgnOf(moves, null, 'b')
    expect(pgn).toContain('[White "Stockfish"]')
    expect(pgn).toContain('[Black "Kamu"]')
  })
  it('Result menurut hasil dan warna pengguna', () => {
    expect(pgnOf(moves, { result: 'menang', reason: 'skakmat' }, 'w')).toContain('[Result "1-0"]')
    expect(pgnOf(moves, { result: 'menang', reason: 'skakmat' }, 'b')).toContain('[Result "0-1"]')
    expect(pgnOf(moves, { result: 'kalah', reason: 'menyerah' }, 'w')).toContain('[Result "0-1"]')
    expect(pgnOf(moves, { result: 'remis', reason: 'pat' }, 'w')).toContain('[Result "1/2-1/2"]')
  })
  it('urutan langkah benar dan PGN dapat diparse ulang', () => {
    const pgn = pgnOf(moves, { result: 'kalah', reason: 'menyerah' }, 'w')
    const g = new Chess()
    g.loadPgn(pgn)
    expect(g.history({ verbose: true }).map((m) => m.lan)).toEqual(moves)
    expect(pgn.trimEnd().endsWith('0-1')).toBe(true)
  })
})

describe('fenOf dan queenPromo', () => {
  it('fenOf', () => {
    expect(fenOf([])).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
    expect(fenOf(['e2e4']).split(' ')[1]).toBe('b')
  })
  it('queenPromo: hanya pion yang mencapai baris terakhir', () => {
    expect(queenPromo('8/P7/8/8/8/8/8/k6K w - - 0 1', 'a7a8')).toBe('a7a8q')
    expect(queenPromo('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e4')).toBe('e2e4')
  })
})
