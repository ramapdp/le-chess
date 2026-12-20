// Menyalin Stockfish single-thread (lite dan penuh) dari node_modules ke public/engine/ (berkas statis, tidak dikomit).
// Nama berkas Stockfish memuat nomor versi, jadi nama sebenarnya ditulis ke engine.json.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const pkg = join('node_modules', 'stockfish')
const bin = join(pkg, 'bin')
const out = join('public', 'engine')

function fail(msg) {
  console.error(`copy-engine: ${msg}`)
  process.exit(1)
}

if (!existsSync(bin)) fail('paket "stockfish" belum terpasang. Jalankan: npm install')
mkdirSync(out, { recursive: true })
const names = {}
for (const [variant, pattern] of [['lite', /^stockfish-[\d.]+-lite-single\.js$/], ['full', /^stockfish-[\d.]+-single\.js$/]]) {
  const js = readdirSync(bin).filter((f) => pattern.test(f))
  if (js.length !== 1) fail(`butuh tepat satu berkas ${variant} di ${bin}, ditemukan: ${js.join(', ') || 'tidak ada'}`)
  const wasm = js[0].replace(/\.js$/, '.wasm')
  if (!existsSync(join(bin, wasm))) fail(`${wasm} tidak ada di ${bin}`)
  for (const f of [js[0], wasm]) cpSync(join(bin, f), join(out, f))
  names[variant] = js[0]
}
cpSync(join(pkg, 'Copying.txt'), join(out, 'COPYING.txt')) // teks lisensi GPL-3.0 ikut didistribusikan
writeFileSync(join(out, 'engine.json'), JSON.stringify(names) + '\n')
console.log(`copy-engine: ${Object.values(names).join(', ')} -> ${out}/`)
