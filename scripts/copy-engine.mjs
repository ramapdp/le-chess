// Menyalin Stockfish lite single-thread dari node_modules ke public/engine/ (berkas statis, tidak dikomit).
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
const js = readdirSync(bin).filter((f) => /^stockfish-.*-lite-single\.js$/.test(f))
if (js.length !== 1) fail(`butuh tepat satu berkas *-lite-single.js di ${bin}, ditemukan: ${js.join(', ') || 'tidak ada'}`)
const wasm = js[0].replace(/\.js$/, '.wasm')
if (!existsSync(join(bin, wasm))) fail(`${wasm} tidak ada di ${bin}`)

mkdirSync(out, { recursive: true })
for (const f of [js[0], wasm]) cpSync(join(bin, f), join(out, f))
cpSync(join(pkg, 'Copying.txt'), join(out, 'COPYING.txt')) // teks lisensi GPL-3.0 ikut didistribusikan
writeFileSync(join(out, 'engine.json'), JSON.stringify({ js: js[0] }) + '\n')
console.log(`copy-engine: ${js[0]} -> ${out}/`)
