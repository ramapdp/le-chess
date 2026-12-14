// Uji asap dengan Stockfish ASLI (lite, single-thread) dari paket npm `stockfish`, dijalankan sebagai proses Node.
// Memastikan protokol UCI, normalisasi sudut pandang, dan pembatalan bekerja dengan engine sungguhan.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { createStockfish, type WorkerLike } from './stockfish'

const enginePath = (createRequire(import.meta.url)('stockfish') as { findEngine(f: string): string }).findEngine('lite-single')

/** Membungkus proses engine sebagai WorkerLike: stdin = postMessage, stdout per baris = onmessage. */
function nodeWorker(): WorkerLike {
  const child = spawn(process.execPath, [enginePath], { stdio: 'pipe' })
  const w: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (cmd) => child.stdin.write(cmd + '\n'),
    terminate: () => child.kill(),
  }
  let buf = ''
  child.stdout.on('data', (chunk: Buffer) => {
    buf += chunk.toString()
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    lines.forEach((l) => w.onmessage?.({ data: l.trim() }))
  })
  child.on('error', (e) => w.onerror?.(e))
  return w
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
// Hitam jalan dan bisa memberi mat dalam 1 dengan Qh4# (1. f3 e5 2. g4).
const MATE_IN_1_BLACK = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'

describe('Stockfish asli', () => {
  it('posisi awal: seimbang, dua garis, pv tidak kosong', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    try {
      const r = await engine.analyze({ fen: START, depth: 8, multiPv: 2 })
      expect(r.lines.length).toBe(2)
      const first = r.lines[0].eval
      expect('cp' in first && Math.abs(first.cp)).toBeLessThan(100)
      expect(r.lines[0].pv.length).toBeGreaterThan(0)
    } finally {
      engine.dispose()
    }
  }, 30_000)

  it('hitam jalan: hitam memberi mat dalam 1 -> mate negatif (sudut pandang putih)', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    try {
      const r = await engine.analyze({ fen: MATE_IN_1_BLACK, depth: 6, multiPv: 1 })
      expect(r.lines[0].eval).toEqual({ mate: -1 })
      expect(r.lines[0].pv[0]).toBe('d8h4')
    } finally {
      engine.dispose()
    }
  }, 30_000)

  it('skor setelah 1.e4 (hitam jalan) tetap dari sudut pandang putih: tidak jauh negatif', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    try {
      const r = await engine.analyze({ fen: AFTER_E4, depth: 8, multiPv: 1 })
      const e = r.lines[0].eval
      expect('cp' in e && e.cp).toBeGreaterThan(-100)
    } finally {
      engine.dispose()
    }
  }, 30_000)

  it('stop() membatalkan analisis dalam proses', async () => {
    const engine = createStockfish({ createWorker: nodeWorker, hashMb: 16 })
    const p = engine.analyze({ fen: START, depth: 40, multiPv: 1 })
    const settled = p.then(() => 'ok', (e: Error) => e.name)
    setTimeout(() => engine.stop(), 300)
    expect(await settled).toBe('AbortError')
  }, 30_000)
})
