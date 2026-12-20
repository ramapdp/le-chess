import { tr } from '@/shared/i18n'
import { loadSettings } from '@/shared/lib/settings'
import type { BotEngine } from './engine'
import { createStockfish, type WorkerLike } from './stockfish'

/**
 * Membuat engine Stockfish di browser. Nama berkas engine dibaca dari /engine/engine.json
 * yang dibuat oleh `npm run copy-engine` (nama berkas Stockfish memuat nomor versi).
 */
export async function createBrowserEngine(): Promise<BotEngine> {
  const variant = loadSettings().engine
  let js: string | undefined
  try {
    const res = await fetch('/engine/engine.json')
    js = ((await res.json()) as Partial<Record<typeof variant, string>>)[variant]
  } catch { /* ditangani di bawah */ }
  if (!js) {
    throw new Error(tr('Berkas engine tidak ditemukan. Jalankan: npm run copy-engine'))
  }
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  return createStockfish({
    hashMb: isTouch ? 16 : 32,
    // Versi penuh: unduhan ±99 MB ikut terhitung saat start, dan tiap analisis lebih lambat.
    timeoutMs: variant === 'full' ? 300_000 : 60_000,
    createWorker: () => new Worker(`/engine/${js}`) as unknown as WorkerLike,
  })
}
