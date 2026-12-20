import { tr } from '@/shared/i18n'
import type { Engine } from './engine'
import { createStockfish, type WorkerLike } from './stockfish'

/**
 * Membuat engine Stockfish di browser. Nama berkas engine dibaca dari /engine/engine.json
 * yang dibuat oleh `npm run copy-engine` (nama berkas Stockfish memuat nomor versi).
 */
export async function createBrowserEngine(): Promise<Engine> {
  let js: string
  try {
    const res = await fetch('/engine/engine.json')
    js = ((await res.json()) as { js: string }).js
  } catch {
    throw new Error(tr('Berkas engine tidak ditemukan. Jalankan: npm run copy-engine'))
  }
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  return createStockfish({
    hashMb: isTouch ? 16 : 32,
    createWorker: () => new Worker(`/engine/${js}`) as unknown as WorkerLike,
  })
}
